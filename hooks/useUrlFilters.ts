import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { useCallback } from 'react';
import type { Filters } from '@/hooks/userFormationsFilter';
import { DEFAULT_SORT_OPTION, sortOptions } from '@/lib/constants';

export type ViewMode = 'grid' | 'list';

/** Tri et vue de la liste, gardés dans l'URL comme les filtres (retour d'une fiche). */
export type DisplayOptions = { sortOption: string; viewMode: ViewMode };

// Valeurs par défaut absentes de l'URL ; « vue=liste » plutôt que la valeur interne
const SORT_PARAM = 'tri';
const VIEW_PARAM = 'vue';
const LIST_VIEW_VALUE = 'liste';

export function useUrlFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  // replace + scroll: false : changer un filtre ne remonte pas la page et n'ajoute pas
  // d'entrée dans l'historique (Précédent quitte la recherche au lieu de rejouer chaque coche)
  const replaceParams = useCallback((edit: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    edit(params);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [pathname, router, searchParams]);

  const updateUrl = useCallback((filters: Filters) => {
    replaceParams((params) => {
      Object.entries(filters).forEach(([key, value]) => {
        const hasValue = Array.isArray(value) ? value.length > 0 : Boolean(value);
        if (hasValue) {
          const urlKey = key === 'searchQuery' ? 'recherche' : key;
          params.set(urlKey, Array.isArray(value) ? value.join(',') : value.toString());
        } else {
          params.delete(key === 'searchQuery' ? 'recherche' : key);
        }
      });
    });
  }, [replaceParams]);

  const updateDisplayInUrl = useCallback(({ sortOption, viewMode }: DisplayOptions) => {
    replaceParams((params) => {
      if (sortOption === DEFAULT_SORT_OPTION) params.delete(SORT_PARAM);
      else params.set(SORT_PARAM, sortOption);
      if (viewMode === 'list') params.set(VIEW_PARAM, LIST_VIEW_VALUE);
      else params.delete(VIEW_PARAM);
    });
  }, [replaceParams]);

  const getFiltersFromUrl = (): Filters => ({
    searchQuery: searchParams?.get('recherche') ?? '',
    location: searchParams?.get('location') ?? '',
    discipline: searchParams?.get('discipline') ?? '',
    niveaux: (searchParams?.get('niveaux') ?? '').split(',').filter(Boolean),
    organisateur: searchParams?.get('organisateur') ?? '',
    comites: (searchParams?.get('comites') ?? '').split(',').filter(Boolean),
    startDate: searchParams?.get('startDate') ?? '',
    endDate: searchParams?.get('endDate') ?? '',
    availableOnly: searchParams?.get('availableOnly') === 'true',
    showPastFormations: searchParams?.get('showPastFormations') === 'true'
  });

  const getDisplayFromUrl = (): DisplayOptions => {
    const sort = searchParams?.get(SORT_PARAM) ?? '';
    return {
      sortOption: sortOptions.some((option) => option.value === sort) ? sort : DEFAULT_SORT_OPTION,
      viewMode: searchParams?.get(VIEW_PARAM) === LIST_VIEW_VALUE ? 'list' : 'grid',
    };
  };

  return { updateUrl, getFiltersFromUrl, updateDisplayInUrl, getDisplayFromUrl };
}
