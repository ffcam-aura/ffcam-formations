import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import {
  BreadcrumbStructuredData,
  FormationStructuredData,
  OrganizationStructuredData,
  WebSiteStructuredData,
} from './StructuredData';

const INJECTION = '</script><script>alert(1)</script>';

const baseFormation = {
  titre: 'Stage alpinisme',
  discipline: 'Alpinisme',
  lieu: 'Chamonix',
  dates: ['2027-03-14T00:00:00.000Z', '2027-03-16T00:00:00.000Z'],
  tarif: 250,
  placesRestantes: 4 as number | null,
  organisateur: 'Club test',
};

/** Renvoie les blocs JSON-LD rendus, relus comme JSON. */
function readJsonLd(container: HTMLElement) {
  const scripts = Array.from(container.querySelectorAll('script[type="application/ld+json"]'));
  return scripts.map(s => JSON.parse(s.innerHTML));
}

describe('StructuredData : échappement du JSON-LD', () => {
  it('un titre, un organisateur ou un lieu contenant </script> ne ferment pas la balise', () => {
    const { container } = render(
      <FormationStructuredData
        formation={{ ...baseFormation, titre: INJECTION, organisateur: INJECTION, lieu: INJECTION }}
      />
    );

    // Une seule balise script, sans script injecté à côté
    expect(container.querySelectorAll('script')).toHaveLength(1);
    expect(container.innerHTML).not.toContain('<script>alert(1)');

    const [data] = readJsonLd(container);
    expect(data.name).toBe(INJECTION);
    expect(data.provider.name).toBe(INJECTION);
    expect(data.locationCreated.name).toBe(INJECTION);
  });

  it('une discipline contenant </script> dans le fil d’Ariane ne ferme pas la balise', () => {
    const { container } = render(
      <BreadcrumbStructuredData items={[{ name: 'Accueil', url: 'https://formations.ffcam-aura.fr' }, { name: INJECTION }]} />
    );

    expect(container.querySelectorAll('script')).toHaveLength(1);
    expect(container.innerHTML).not.toContain('<script>alert(1)');

    const [data] = readJsonLd(container);
    expect(data.itemListElement[1].name).toBe(INJECTION);
  });

  it('les blocs statiques restent du JSON valide', () => {
    const { container } = render(
      <>
        <OrganizationStructuredData />
        <WebSiteStructuredData />
      </>
    );
    const [org, site] = readJsonLd(container);
    expect(org['@type']).toBe('Organization');
    expect(site['@type']).toBe('WebSite');
  });
});

describe('StructuredData : disponibilité et recherche', () => {
  const availabilityOf = (placesRestantes: number | null) => {
    const { container } = render(
      <FormationStructuredData formation={{ ...baseFormation, placesRestantes }} />
    );
    return readJsonLd(container)[0].offers.availability;
  };

  it('déclare InStock quand il reste des places', () => {
    expect(availabilityOf(3)).toBe('https://schema.org/InStock');
  });

  it('déclare SoldOut seulement quand il ne reste aucune place', () => {
    expect(availabilityOf(0)).toBe('https://schema.org/SoldOut');
  });

  it("omet la disponibilité quand le nombre de places est inconnu", () => {
    expect(availabilityOf(null)).toBeUndefined();
  });

  it("omet la disponibilité d'une formation retirée du site FFCAM, même avec des places", () => {
    const { container } = render(
      <FormationStructuredData formation={{ ...baseFormation, placesRestantes: 8 }} withdrawn />
    );
    expect(readJsonLd(container)[0].offers.availability).toBeUndefined();
  });

  it('la SearchAction cible le paramètre recherche lu par la page d’accueil', () => {
    const { container } = render(<WebSiteStructuredData />);
    const [site] = readJsonLd(container);
    const template: string = site.potentialAction.target.urlTemplate;

    expect(template).toContain('recherche={search_term_string}');
    expect(template).not.toContain('searchQuery');
  });
});
