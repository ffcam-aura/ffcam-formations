import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { formatFilters, sortFormations } from './formationFilter';
import { defaultFilters } from '@/hooks/userFormationsFilter';
import { makeFormation } from '@/test/factories';

describe('formatFilters — comité régional organisateur', () => {
  const future = ['2999-06-01T00:00:00.000Z'];
  const formations = [
    makeFormation({ reference: '2027FCCOPPE84712', dates: future }), // Auvergne-Rhône-Alpes
    makeFormation({ reference: '2027FCCOPIN75706', dates: future }), // Nouvelle-Aquitaine
    makeFormation({ reference: '2026SNSMIQT93701', dates: future }), // PACA
    makeFormation({ reference: 'REF-SANS-REGION', dates: future }),
  ];
  const refs = (list: typeof formations) => list.map(f => f.reference);

  it('ne filtre pas sans comité sélectionné', () => {
    expect(formatFilters(formations, defaultFilters)).toHaveLength(4);
  });

  it('garde les formations des comités sélectionnés (choix multiple)', () => {
    expect(refs(formatFilters(formations, { ...defaultFilters, comites: ['84', '93'] })))
      .toEqual(['2027FCCOPPE84712', '2026SNSMIQT93701']);
  });

  it('se combine avec les autres filtres', () => {
    const mixed = [
      ...formations,
      makeFormation({ reference: '2027ESESINT84701', discipline: 'Escalade', dates: future }),
    ];
    expect(refs(formatFilters(mixed, { ...defaultFilters, comites: ['84'], discipline: 'Escalade' })))
      .toEqual(['2027ESESINT84701']);
  });
});

describe('formatFilters — niveau de stage', () => {
  const future = ['2999-06-01T00:00:00.000Z'];
  const formations = [
    makeFormation({ reference: '2027SNSMINI84701', discipline: 'Ski alpinisme', dates: future }), // formation initiateur 1er degré
    makeFormation({ reference: '2027SNSMINT84701', discipline: 'Ski alpinisme', dates: future }), // certification 1er degré
    makeFormation({ reference: '2027SNSMRIN84701', discipline: 'Ski alpinisme', dates: future }), // recyclage
    makeFormation({ reference: '2027ESESINT84701', discipline: 'Escalade', dates: future }),
    makeFormation({ reference: 'REF-SANS-NIVEAU', discipline: 'Ski alpinisme', dates: future }),
  ];
  const refs = (list: typeof formations) => list.map(f => f.reference);

  it('ne filtre pas sans niveau sélectionné', () => {
    expect(formatFilters(formations, defaultFilters)).toHaveLength(5);
  });

  it('accepte plusieurs niveaux', () => {
    expect(refs(formatFilters(formations, { ...defaultFilters, niveaux: ['initiateur-1-formation', 'recyclage'] })))
      .toEqual(['2027SNSMINI84701', '2027SNSMRIN84701']);
  });

  it('se combine avec la discipline (cas de l’issue #31)', () => {
    expect(refs(formatFilters(formations, {
      ...defaultFilters,
      discipline: 'Ski alpinisme',
      niveaux: ['initiateur-1-certification'],
    }))).toEqual(['2027SNSMINT84701']);
  });
});

// Les dates arrivent de l'API en ISO à minuit UTC (colonne @db.Date). Le filtre et
// l'affichage doivent donner le même jour à Paris et aux Antilles.
describe.each(['Europe/Paris', 'America/Guadeloupe'])('formatFilters : dates (TZ=%s)', (tz) => {
  const originalTz = process.env.TZ;
  beforeEach(() => {
    process.env.TZ = tz;
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T15:00:00.000Z')); // le 14 à Paris comme aux Antilles
  });
  afterEach(() => {
    vi.useRealTimers();
    process.env.TZ = originalTz;
  });

  const lastSeenAt = '2026-12-14T04:00:38.000Z';
  const iso = (day: string) => `${day}T00:00:00.000Z`;
  // « Du 06/02/2027 au 08/02/2027 » : seules les bornes sont stockées
  const plage = makeFormation({ reference: 'PLAGE', dates: [iso('2027-02-06'), iso('2027-02-08')], lastSeenAt });
  const jour = makeFormation({ reference: 'JOUR', dates: [iso('2027-02-10')], lastSeenAt });
  const longue = makeFormation({ reference: 'LONGUE', dates: [iso('2027-02-01'), iso('2027-02-10')], lastSeenAt });
  const formations = [plage, jour, longue];
  const refs = (list: { reference: string }[]) => list.map((f) => f.reference);
  const filtrer = (startDate: string, endDate: string) =>
    refs(formatFilters(formations, { ...defaultFilters, startDate, endDate }));

  it('recherche sur un seul jour (début = fin)', () => {
    expect(filtrer('2027-02-10', '2027-02-10')).toEqual(['JOUR', 'LONGUE']);
  });

  it('inclut une formation qui tombe le dernier jour de la période', () => {
    expect(filtrer('2027-02-09', '2027-02-10')).toEqual(['JOUR', 'LONGUE']);
  });

  it('une date de début seule filtre (« à partir du »)', () => {
    expect(filtrer('2027-02-09', '')).toEqual(['JOUR', 'LONGUE']);
  });

  it('une date de fin seule filtre (« jusqu’au »)', () => {
    expect(filtrer('', '2027-02-06')).toEqual(['PLAGE', 'LONGUE']);
  });

  it('trouve une formation dont la plage continue couvre la période sans en avoir les bornes', () => {
    expect(filtrer('2027-02-07', '2027-02-07')).toEqual(['PLAGE', 'LONGUE']);
    expect(filtrer('2027-02-03', '2027-02-05')).toEqual(['LONGUE']);
  });

  it('exclut une formation entièrement hors de la période', () => {
    expect(filtrer('2027-02-11', '2027-02-28')).toEqual([]);
  });

  it("garde une formation du jour même (jour calendaire du visiteur, pas l'instant UTC)", () => {
    const aujourdhui = makeFormation({ reference: 'AUJOURDHUI', dates: [iso('2026-12-14')], lastSeenAt });
    const hier = makeFormation({ reference: 'HIER', dates: [iso('2026-12-13')], lastSeenAt });
    expect(refs(formatFilters([aujourdhui, hier], defaultFilters))).toEqual(['AUJOURDHUI']);
    if (tz === 'America/Guadeloupe') {
      // 21 h aux Antilles = 01 h UTC le 15 : pour le visiteur, c'est encore le 14
      vi.setSystemTime(new Date('2026-12-14T21:00:00-04:00'));
      expect(refs(formatFilters([aujourdhui, hier], defaultFilters))).toEqual(['AUJOURDHUI']);
    }
  });
});

describe('formatFilters : formations sans date reconnue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T12:00:00.000Z'));
  });
  afterEach(() => vi.useRealTimers());

  const lastSync = '2026-12-14T04:00:38.000Z';
  const aVenir = makeFormation({ reference: 'A-VENIR', dates: ['2027-02-06T00:00:00.000Z'], lastSeenAt: lastSync });
  const sansDateEnLigne = makeFormation({ reference: 'SANS-DATE', dates: [], lastSeenAt: '2026-12-14T04:00:20.000Z' });
  const sansDateAncienne = makeFormation({ reference: 'SANS-DATE-ANCIENNE', dates: [], lastSeenAt: '2025-03-01T04:00:00.000Z' });
  const refs = (list: { reference: string }[]) => list.map((f) => f.reference);

  it('affiche par défaut une formation sans date vue au dernier sync', () => {
    expect(refs(formatFilters([aVenir, sansDateEnLigne, sansDateAncienne], defaultFilters)))
      .toEqual(['A-VENIR', 'SANS-DATE']);
  });

  it('range une formation sans date disparue du site avec les formations passées', () => {
    expect(refs(formatFilters([aVenir, sansDateEnLigne, sansDateAncienne], { ...defaultFilters, showPastFormations: true })))
      .toEqual(['A-VENIR', 'SANS-DATE', 'SANS-DATE-ANCIENNE']);
  });

  it('ne la retient pas quand une période est demandée', () => {
    expect(refs(formatFilters([aVenir, sansDateEnLigne], { ...defaultFilters, startDate: '2027-01-01' })))
      .toEqual(['A-VENIR']);
  });
});

describe('sortFormations : formations sans date', () => {
  const tot = makeFormation({ reference: 'TOT', dates: ['2027-01-10T00:00:00.000Z'] });
  const tard = makeFormation({ reference: 'TARD', dates: ['2027-05-10T00:00:00.000Z', '2027-05-12T00:00:00.000Z'] });
  const sansDate = makeFormation({ reference: 'SANS-DATE', dates: [] });
  const refs = (list: { reference: string }[]) => list.map((f) => f.reference);

  it('les place en fin de liste dans le tri par date croissante (tri par défaut)', () => {
    expect(refs(sortFormations([sansDate, tard, tot], 'date-asc'))).toEqual(['TOT', 'TARD', 'SANS-DATE']);
  });

  it('les place aussi en fin de liste dans le tri par date décroissante', () => {
    expect(refs(sortFormations([tot, sansDate, tard], 'date'))).toEqual(['TARD', 'TOT', 'SANS-DATE']);
  });
});
