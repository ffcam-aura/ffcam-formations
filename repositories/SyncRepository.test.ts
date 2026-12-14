import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SyncRepository } from './SyncRepository';
import { prisma } from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({
    prisma: {
        formations: {
            aggregate: vi.fn(),
            count: vi.fn()
        }
    }
}));

describe('SyncRepository.countFormationsSeenInLastSync', () => {
    beforeEach(() => {
        vi.mocked(prisma.formations.aggregate).mockReset();
        vi.mocked(prisma.formations.count).mockReset();
    });

    it("compte les formations vues dans l'heure qui précède le dernier sync", async () => {
        vi.mocked(prisma.formations.aggregate).mockResolvedValue(
            { _max: { last_seen_at: new Date('2026-12-14T04:00:38.000Z') } } as never
        );
        vi.mocked(prisma.formations.count).mockResolvedValue(267);

        await expect(new SyncRepository().countFormationsSeenInLastSync()).resolves.toBe(267);
        expect(prisma.formations.count).toHaveBeenCalledWith({
            where: { last_seen_at: { gte: new Date('2026-12-14T03:00:38.000Z') } }
        });
    });

    it('renvoie 0 sans requête de comptage quand aucun sync n\'a eu lieu', async () => {
        vi.mocked(prisma.formations.aggregate).mockResolvedValue({ _max: { last_seen_at: null } } as never);

        await expect(new SyncRepository().countFormationsSeenInLastSync()).resolves.toBe(0);
        expect(prisma.formations.count).not.toHaveBeenCalled();
    });
});
