import { describe, it, expect } from 'vitest';
import { escapeHtml, safeHttpUrl } from './html';

describe('escapeHtml', () => {
  it('échappe les cinq caractères spéciaux du HTML', () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`))
      .toBe('&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
  });

  it('laisse le texte ordinaire intact', () => {
    expect(escapeHtml('Stage alpinisme à Chamonix, niveau 6a')).toBe('Stage alpinisme à Chamonix, niveau 6a');
  });
});

describe('safeHttpUrl', () => {
  it('accepte les URL http et https', () => {
    expect(safeHttpUrl('https://www.ffcam.fr/export/pdf/123')).toBe('https://www.ffcam.fr/export/pdf/123');
    expect(safeHttpUrl('http://example.org/doc.pdf')).toBe('http://example.org/doc.pdf');
  });

  it('refuse les autres schémas et les valeurs invalides', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('JaVaScRiPt:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,<b>x</b>')).toBeNull();
    expect(safeHttpUrl('/export/pdf/123')).toBeNull();
    expect(safeHttpUrl('')).toBeNull();
  });
});
