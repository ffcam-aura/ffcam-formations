import { useEffect } from "react";
import { LayoutGrid, List } from "lucide-react";
import { sortOptions } from "@/lib/constants";
import { useUrlFilters, type ViewMode } from "@/hooks/useUrlFilters";

type FormationsToolbarProps = {
  formationCount: number;
  sortOption: string;
  setSortOption: (option: string) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
};

export function FormationsToolbar({
  formationCount,
  sortOption,
  setSortOption,
  viewMode,
  setViewMode
}: FormationsToolbarProps) {
  const { updateDisplayInUrl, getDisplayFromUrl } = useUrlFilters();

  // Tri et vue lus dans l'URL au chargement, comme les filtres : au retour d'une fiche,
  // la liste revient dans le même ordre et la position de défilement retombe juste.
  useEffect(() => {
    const fromUrl = getDisplayFromUrl();
    if (fromUrl.sortOption !== sortOption) setSortOption(fromUrl.sortOption);
    if (fromUrl.viewMode !== viewMode) setViewMode(fromUrl.viewMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeSort = (option: string) => {
    setSortOption(option);
    updateDisplayInUrl({ sortOption: option, viewMode });
  };

  const changeView = (mode: ViewMode) => {
    setViewMode(mode);
    updateDisplayInUrl({ sortOption, viewMode: mode });
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      <p className="text-gray-600 text-center sm:text-left">
        {formationCount} formation{formationCount > 1 ? 's' : ''} trouvée{formationCount > 1 ? 's' : ''}
      </p>

      <div className="flex items-center gap-2 justify-center sm:justify-end">
        <select
          onChange={(e) => changeSort(e.target.value)}
          value={sortOption}
          aria-label="Trier les formations"
          className="px-3 sm:px-4 py-2 min-h-[44px] border rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 text-sm sm:text-base"
        >
          {sortOptions.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <div className="border rounded-lg overflow-hidden flex bg-white">
          <button
            type="button"
            onClick={() => changeView('grid')}
            className={`p-2.5 sm:p-2 min-w-[44px] min-h-[44px] sm:min-h-0 ${viewMode === 'grid' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            aria-label="Vue grille"
            aria-pressed={viewMode === 'grid'}
          >
            <LayoutGrid className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => changeView('list')}
            className={`p-2.5 sm:p-2 min-w-[44px] min-h-[44px] sm:min-h-0 ${viewMode === 'list' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            aria-label="Vue liste"
            aria-pressed={viewMode === 'list'}
          >
            <List className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
