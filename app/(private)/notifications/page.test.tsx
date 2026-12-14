import { describe, it, expect, vi, beforeEach } from 'vitest';

const { getCachedDisciplines } = vi.hoisted(() => ({ getCachedDisciplines: vi.fn() }));

vi.mock('@/lib/cachedFormations', () => ({ getCachedDisciplines }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/features/notifications/NotificationsForm', () => ({ default: () => null }));

import NotificationsPage from './page';

describe('page /notifications', () => {
  beforeEach(() => {
    getCachedDisciplines.mockReset();
  });

  it('propose les disciplines lues dans le cache partagé', async () => {
    getCachedDisciplines.mockResolvedValue(['Alpinisme', 'Escalade']);

    const element = await NotificationsPage();

    expect(getCachedDisciplines).toHaveBeenCalledTimes(1);
    expect(element.props.initialDisciplines).toEqual([
      { id: 'Alpinisme', label: 'Alpinisme' },
      { id: 'Escalade', label: 'Escalade' },
    ]);
  });

  it('affiche le formulaire sans discipline si la lecture échoue', async () => {
    getCachedDisciplines.mockRejectedValue(new Error("Can't reach database server"));

    const element = await NotificationsPage();

    expect(element.props.initialDisciplines).toEqual([]);
  });
});
