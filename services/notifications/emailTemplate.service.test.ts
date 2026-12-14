import { describe, it, expect, vi } from 'vitest';
import { EmailTemplateRenderer } from './emailTemplate.service';
import { makeFormation } from '@/test/factories';

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const renderDates = (dates: string[]): string => {
  const html = new EmailTemplateRenderer().render([makeFormation({ dates })]);
  const match = html.match(/<strong>Dates:<\/strong>\s*([^<]*?)\s*<\/li>/);
  return match ? match[1] : '';
};

describe('EmailTemplateRenderer — dates', () => {
  it('affiche une date unique en toutes lettres', () => {
    expect(renderDates(['2025-03-14T00:00:00.000Z'])).toBe('14 mars 2025');
  });

  it('regroupe une plage sur un même mois', () => {
    expect(renderDates(['2025-03-16T00:00:00.000Z', '2025-03-14T00:00:00.000Z']))
      .toBe('du 14 au 16 mars 2025');
  });

  it('gère une plage à cheval sur deux mois', () => {
    expect(renderDates(['2025-02-28T00:00:00.000Z', '2025-03-02T00:00:00.000Z']))
      .toBe('du 28 février au 2 mars 2025');
  });

  it('gère une plage à cheval sur deux années', () => {
    expect(renderDates(['2025-12-30T00:00:00.000Z', '2026-01-02T00:00:00.000Z']))
      .toBe('du 30 décembre 2025 au 2 janvier 2026');
  });

  it('accepte les dates sans heure', () => {
    expect(renderDates(['2024-05-01', '2024-05-02'])).toBe('du 1er au 2 mai 2024');
  });

  it('écrit « 1er » pour le premier du mois', () => {
    expect(renderDates(['2025-03-01T00:00:00.000Z'])).toBe('1er mars 2025');
    expect(renderDates(['2025-02-27T00:00:00.000Z', '2025-03-01T00:00:00.000Z']))
      .toBe('du 27 février au 1er mars 2025');
  });

  it("n'affiche jamais le format ISO brut", () => {
    const html = new EmailTemplateRenderer().render([
      makeFormation({ dates: ['2025-03-14T00:00:00.000Z', '2025-03-16T00:00:00.000Z'] }),
    ]);
    expect(html).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
  });

  it('ignore les dates vides ou invalides', () => {
    expect(renderDates(['', 'pas-une-date', '2025-03-14T00:00:00.000Z'])).toBe('14 mars 2025');
    expect(renderDates([])).toBe('Dates non spécifiées');
    expect(renderDates(['pas-une-date'])).toBe('Dates non spécifiées');
  });
});

describe('EmailTemplateRenderer — échappement des données FFCAM', () => {
  const render = (overrides: Parameters<typeof makeFormation>[0]) =>
    new EmailTemplateRenderer().render([makeFormation(overrides)]);

  it('échappe le HTML du titre, de la discipline et des détails', () => {
    const html = render({
      titre: '<b>x</b>',
      discipline: '<i>Alpi</i>',
      lieu: '<img src=x onerror=alert(1)>',
      informationStagiaire: '<a href="https://phishing.example">Inscription</a>',
      organisateur: 'Club "A" & B',
    });

    expect(html).not.toContain('<b>x</b>');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).not.toContain('<i>Alpi</i>');
    expect(html).toContain('&lt;i&gt;Alpi&lt;/i&gt;');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('https://phishing.example"');
    expect(html).toContain('Club &quot;A&quot; &amp; B');
  });

  it("un guillemet dans l'URL d'un document ne casse pas l'attribut href", () => {
    const html = render({
      documents: [{ type: 'inscription', nom: 'Fiche <b>2027</b>', url: 'https://www.ffcam.fr/export/pdf/1" onclick="alert(1)' }],
    });

    expect(html).toContain('href="https://www.ffcam.fr/export/pdf/1&quot; onclick=&quot;alert(1)"');
    expect(html).not.toContain('" onclick="');
    expect(html).toContain('Fiche &lt;b&gt;2027&lt;/b&gt; (inscription)');
  });

  it("n'affiche aucun lien pour une URL de document qui n'est pas en http(s)", () => {
    const html = render({
      documents: [{ type: 'cursus', nom: 'Programme', url: 'javascript:alert(1)' }],
    });

    expect(html).not.toContain('javascript:');
    // Le document reste mentionné, sans lien
    expect(html).toContain('Programme (cursus)');
  });

  it('garde les liens des documents FFCAM habituels', () => {
    const html = render({
      documents: [{ type: 'inscription', nom: 'Bulletin', url: 'https://www.ffcam.fr/export/pdf/42' }],
    });
    expect(html).toContain('href="https://www.ffcam.fr/export/pdf/42"');
  });
});
