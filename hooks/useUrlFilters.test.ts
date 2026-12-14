import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useUrlFilters } from './useUrlFilters';
import type { Filters } from '@/hooks/userFormationsFilter';

const router = { push: vi.fn(), replace: vi.fn() };
let search = '';

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(search),
}));

const filtres: Filters = {
  searchQuery: '',
  location: '',
  discipline: '',
  niveaux: [],
  organisateur: '',
  comites: ['84'],
  startDate: '',
  endDate: '',
  availableOnly: false,
  showPastFormations: false,
};

describe('useUrlFilters', () => {
  beforeEach(() => {
    search = '';
    router.push.mockReset();
    router.replace.mockReset();
  });

  it("met à jour l'URL sans remonter en haut de page ni ajouter d'entrée dans l'historique", () => {
    // Sinon chaque coche d'un filtre ramène la page en haut (liste ouverte hors écran sur mobile)
    // et le bouton Précédent repasse par des URLs que les filtres n'affichent plus.
    const { result } = renderHook(() => useUrlFilters());

    result.current.updateUrl(filtres);

    expect(router.replace).toHaveBeenCalledWith('/?comites=84', { scroll: false });
    expect(router.push).not.toHaveBeenCalled();
  });

  describe('tri et vue de la liste', () => {
    it("écrit le tri et la vue dans l'URL en gardant les filtres", () => {
      search = 'comites=84';
      const { result } = renderHook(() => useUrlFilters());

      result.current.updateDisplayInUrl({ sortOption: 'publication-date', viewMode: 'list' });

      expect(router.replace).toHaveBeenCalledWith('/?comites=84&tri=publication-date&vue=liste', { scroll: false });
    });

    it("n'écrit pas les valeurs par défaut", () => {
      search = 'comites=84&tri=price&vue=liste';
      const { result } = renderHook(() => useUrlFilters());

      result.current.updateDisplayInUrl({ sortOption: 'date-asc', viewMode: 'grid' });

      expect(router.replace).toHaveBeenCalledWith('/?comites=84', { scroll: false });
    });

    it("conserve le tri et la vue quand un filtre change", () => {
      search = 'tri=price&vue=liste';
      const { result } = renderHook(() => useUrlFilters());

      result.current.updateUrl(filtres);

      expect(router.replace).toHaveBeenCalledWith('/?tri=price&vue=liste&comites=84', { scroll: false });
    });

    it("relit le tri et la vue de l'URL, et ignore une valeur inconnue", () => {
      search = 'tri=publication-date&vue=liste';
      expect(renderHook(() => useUrlFilters()).result.current.getDisplayFromUrl())
        .toEqual({ sortOption: 'publication-date', viewMode: 'list' });

      search = 'tri=nimporte&vue=mosaique';
      expect(renderHook(() => useUrlFilters()).result.current.getDisplayFromUrl())
        .toEqual({ sortOption: 'date-asc', viewMode: 'grid' });
    });
  });
});
