import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sitemap from '@/app/sitemap';
import { getCachedDisciplines, getCachedFormations } from '@/lib/cachedFormations';
import { makeFormation } from '@/test/factories';

vi.mock('@/lib/cachedFormations', () => ({
  getCachedFormations: vi.fn(),
  getCachedDisciplines: vi.fn(),
}));

const BASE = 'https://formations.ffcam-aura.fr';
const lastSeenAt = '2026-12-14T04:00:38.000Z';

describe('sitemap', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T19:00:00.000Z'));
    vi.mocked(getCachedDisciplines).mockResolvedValue(['Escalade']);
  });
  afterEach(() => vi.useRealTimers());

  it("ne publie pas /notifications, réservée aux comptes connectés", async () => {
    vi.mocked(getCachedFormations).mockResolvedValue([]);
    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).not.toContain(`${BASE}/notifications`);
    expect(urls).toEqual(expect.arrayContaining([BASE, `${BASE}/a-propos`, `${BASE}/politique-confidentialite`]));
  });

  it('publie les fiches à venir, y compris celle du jour et celle aux dates à confirmer, pas les passées', async () => {
    // La liste servie est déjà privée des formations retirées du site FFCAM (FormationRepository)
    vi.mocked(getCachedFormations).mockResolvedValue([
      makeFormation({ reference: '2027ESESINI27704', titre: 'A venir', lieu: 'Lyon', dates: ['2027-06-05T00:00:00.000Z'], lastSeenAt }),
      makeFormation({ reference: '2026ESESINI27701', titre: 'Du jour', lieu: 'Lyon', dates: ['2026-12-14T00:00:00.000Z'], lastSeenAt }),
      makeFormation({ reference: '2027ESESRIN24701', titre: 'Sans date', lieu: 'Lyon', dates: [], lastSeenAt }),
      makeFormation({ reference: '2025ESESINI27701', titre: 'Passee', lieu: 'Lyon', dates: ['2025-06-05T00:00:00.000Z'], lastSeenAt: '2025-06-06T04:00:00.000Z' }),
    ]);

    const fiches = (await sitemap()).map((entry) => entry.url).filter((url) => url.includes('/formation/'));

    expect(fiches).toEqual([
      `${BASE}/formation/a-venir-lyon-2027ESESINI27704`,
      `${BASE}/formation/du-jour-lyon-2026ESESINI27701`,
      `${BASE}/formation/sans-date-lyon-2027ESESRIN24701`,
    ]);
  });
});
