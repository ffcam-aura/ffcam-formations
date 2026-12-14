import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FormationRepository } from './FormationRepository';
import { prisma } from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    formations: { findMany: vi.fn() },
  },
}));

// Dernière sync de prod constatée par l'audit (14/12, 04:00:38 UTC)
const LAST_SYNC = new Date('2026-12-14T04:00:38.000Z');
const hoursBefore = (date: Date, hours: number) => new Date(date.getTime() - hours * 3600 * 1000);

function row(reference: string, lastSeenAt: Date, dates: string[]) {
  return {
    id: 1,
    reference,
    titre: `Formation ${reference}`,
    information_stagiaire: '',
    nombre_participants: 10,
    places_restantes: 8,
    tarif: 100,
    organisateur: 'Org',
    responsable: 'Resp',
    email_contact: null,
    first_seen_at: new Date('2026-10-01T04:00:00.000Z'),
    last_seen_at: lastSeenAt,
    status: 'active',
    disciplines: { nom: 'Ski alpinisme' },
    lieux: { nom: 'Chamonix' },
    types_hebergement: null,
    formations_dates: dates.map((d) => ({ date_debut: new Date(`${d}T00:00:00.000Z`) })),
    formations_documents: [],
  };
}

const refs = (list: { reference: string }[]) => list.map((f) => f.reference).sort();

describe('FormationRepository.findAllFormations : formations retirées du site FFCAM', () => {
  let repository: FormationRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T19:00:00.000Z'));
    repository = new FormationRepository();
  });
  afterEach(() => vi.useRealTimers());

  it('masque une formation à venir absente de la page FFCAM depuis plus de 36 h', async () => {
    vi.mocked(prisma.formations.findMany).mockResolvedValue([
      row('EN-LIGNE', LAST_SYNC, ['2027-02-06']),
      // Exemple réel de l'audit : 2027SNSMINI93706, vue pour la dernière fois le 07/12
      row('2027SNSMINI93706', new Date('2026-12-07T04:00:12.000Z'), ['2027-02-06', '2027-02-08']),
    ] as never);

    expect(refs(await repository.findAllFormations())).toEqual(['EN-LIGNE']);
  });

  it('garde une formation vue dans les 36 h qui précèdent le dernier sync', async () => {
    vi.mocked(prisma.formations.findMany).mockResolvedValue([
      row('DERNIER-SYNC', LAST_SYNC, ['2027-02-06']),
      row('SYNC-PRECEDENT', hoursBefore(LAST_SYNC, 24), ['2027-03-01']),
      row('LIMITE', hoursBefore(LAST_SYNC, 36), ['2027-03-01']),
      row('AU-DELA', hoursBefore(LAST_SYNC, 37), ['2027-03-01']),
    ] as never);

    expect(refs(await repository.findAllFormations())).toEqual(['DERNIER-SYNC', 'LIMITE', 'SYNC-PRECEDENT']);
  });

  it("ne masque pas les formations passées : l'option « formations passées » garde tout l'historique", async () => {
    vi.mocked(prisma.formations.findMany).mockResolvedValue([
      row('EN-LIGNE', LAST_SYNC, ['2027-02-06']),
      row('PASSEE', new Date('2025-03-03T04:00:00.000Z'), ['2025-03-01', '2025-03-02']),
    ] as never);

    expect(refs(await repository.findAllFormations())).toEqual(['EN-LIGNE', 'PASSEE']);
  });

  it('se cale sur le dernier sync et non sur maintenant : un sync en panne ne masque rien', async () => {
    vi.setSystemTime(new Date('2026-12-24T19:00:00.000Z')); // 10 jours sans sync
    vi.mocked(prisma.formations.findMany).mockResolvedValue([
      row('A', LAST_SYNC, ['2027-02-06']),
      row('B', hoursBefore(LAST_SYNC, 2), ['2027-03-01']),
    ] as never);

    expect(refs(await repository.findAllFormations())).toEqual(['A', 'B']);
  });

  it('fait réapparaître la formation dès que la FFCAM la republie', async () => {
    const retiree = row('2027SNSMPSP84705', new Date('2026-11-27T04:00:00.000Z'), ['2027-04-10']);
    vi.mocked(prisma.formations.findMany).mockResolvedValue([row('A', LAST_SYNC, ['2027-02-06']), retiree] as never);
    expect(refs(await repository.findAllFormations())).toEqual(['A']);

    // La sync suivante la revoit : last_seen_at est remis à jour
    vi.mocked(prisma.formations.findMany).mockResolvedValue([
      row('A', LAST_SYNC, ['2027-02-06']),
      { ...retiree, last_seen_at: LAST_SYNC },
    ] as never);
    expect(refs(await repository.findAllFormations())).toEqual(['2027SNSMPSP84705', 'A']);
  });

  it("laisse au navigateur les formations sans date reconnue (pas de date à venir connue)", async () => {
    vi.mocked(prisma.formations.findMany).mockResolvedValue([
      row('A', LAST_SYNC, ['2027-02-06']),
      row('SANS-DATE-RETIREE', new Date('2026-06-01T04:00:00.000Z'), []),
    ] as never);

    expect(refs(await repository.findAllFormations())).toEqual(['A', 'SANS-DATE-RETIREE']);
  });
});
