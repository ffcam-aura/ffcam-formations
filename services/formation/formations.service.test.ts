import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FormationService } from './formations.service';
import { IFormationRepository } from '@/repositories/FormationRepository';
import { makeFormation } from '@/test/factories';

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const makeRepository = () => ({
  upsertFormations: vi.fn().mockResolvedValue(undefined),
  upsertFormation: vi.fn().mockResolvedValue(undefined),
  findFormationByReference: vi.fn(),
  findAllFormations: vi.fn(),
  findAllDisciplines: vi.fn(),
  findRecentFormations: vi.fn(),
  getLastSync: vi.fn(),
});

describe('FormationService (repository mocké)', () => {
  let repository: ReturnType<typeof makeRepository>;
  let service: FormationService;

  beforeEach(() => {
    repository = makeRepository();
    service = new FormationService(repository as IFormationRepository);
  });

  it('convertit les dates JJ/MM/AAAA de la page FFCAM en minuit UTC', async () => {
    await service.upsertFormations([makeFormation({ reference: 'A', dates: ['05/03/2027', '31/12/2027'] })]);

    const [sent] = repository.upsertFormations.mock.calls[0][0];
    expect(sent.dates).toEqual(['2027-03-05T00:00:00.000Z', '2027-12-31T00:00:00.000Z']);
  });

  it('transmet le lot en un seul appel : le repository le découpe lui-même', async () => {
    const formations = Array.from({ length: 120 }, (_, i) => makeFormation({ reference: `R${i}`, dates: [] }));

    await service.upsertFormations(formations);

    expect(repository.upsertFormations).toHaveBeenCalledTimes(1);
    expect(repository.upsertFormations.mock.calls[0][0]).toHaveLength(120);
  });

  it('convertit aussi les dates en import unitaire', async () => {
    await service.upsertFormation(makeFormation({ reference: 'A', dates: ['05/03/2027'] }));

    expect(repository.upsertFormation.mock.calls[0][0].dates).toEqual(['2027-03-05T00:00:00.000Z']);
  });

  it("propage l'erreur du repository (le sync bascule alors en import unitaire)", async () => {
    repository.upsertFormations.mockRejectedValue(new Error('transaction annulée'));

    await expect(service.upsertFormations([makeFormation()])).rejects.toThrow('transaction annulée');
  });
});
