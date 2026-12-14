import { useState, useEffect, useMemo } from "react";
import { useUrlFilters } from '@/hooks/useUrlFilters';
import type { Filters as FiltersState } from '@/hooks/userFormationsFilter';
import { COMITE_TOOLTIP, filterOrganisateursByRegions, type RegionOption } from '@/lib/regions';
import type { NiveauOption } from '@/lib/niveaux';
import { MultiSelect } from '@/components/ui/multi-select';
import { InfoTooltip } from '@/components/ui/info-tooltip';

type FiltersProps = {
  onFilterChange: (filters: FiltersState) => void;
  locations: string[];
  disciplines: string[];
  organisateurs: string[];
  comites: RegionOption[];
  niveaux: NiveauOption[];
  /** Régions (codes) de chaque organisateur, pour restreindre la liste aux comités choisis. */
  organisateurRegions?: Record<string, string[]>;
  showPastFormations: boolean;
  /** Incrémenté par le bouton « Réinitialiser les filtres » de l'état vide : remet les champs et l'URL à zéro. */
  resetSignal?: number;
};

export default function Filters({
  onFilterChange,
  locations,
  disciplines,
  organisateurs,
  comites,
  niveaux,
  organisateurRegions = {},
  showPastFormations,
  resetSignal = 0,
}: FiltersProps) {
  const { updateUrl, getFiltersFromUrl } = useUrlFilters();
  const urlFilters = getFiltersFromUrl();
  const [selectedLocation, setSelectedLocation] = useState<string>("");
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>("");
  const [selectedNiveaux, setSelectedNiveaux] = useState<string[]>([]);
  const [selectedOrganisateur, setSelectedOrganisateur] = useState<string>("");
  const [selectedComites, setSelectedComites] = useState<string[]>([]);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [showAvailableOnly, setShowAvailableOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showPast, setShowPast] = useState(showPastFormations);

  useEffect(() => {
    const filters = {
      searchQuery,
      location: selectedLocation,
      discipline: selectedDiscipline,
      niveaux: selectedNiveaux,
      organisateur: selectedOrganisateur,
      comites: selectedComites,
      startDate,
      endDate,
      availableOnly: showAvailableOnly,
      showPastFormations: showPast,
    };

    onFilterChange(filters);
    updateUrl(filters);
  }, [searchQuery, selectedLocation, selectedDiscipline, selectedNiveaux, selectedOrganisateur, selectedComites, startDate, endDate, showAvailableOnly, showPast]);

  // Initialiser les filtres depuis l'URL au chargement
  useEffect(() => {
    setSearchQuery(urlFilters.searchQuery);
    setSelectedLocation(urlFilters.location);
    setSelectedDiscipline(urlFilters.discipline);
    setSelectedNiveaux(urlFilters.niveaux);
    setSelectedOrganisateur(urlFilters.organisateur);
    setSelectedComites(urlFilters.comites);
    setStartDate(urlFilters.startDate);
    setEndDate(urlFilters.endDate);
    setShowAvailableOnly(urlFilters.availableOnly);
    setShowPast(urlFilters.showPastFormations);
  }, []);

  // Organisateurs proposés : seulement ceux des comités régionaux sélectionnés
  const availableOrganisateurs = useMemo(
    () => filterOrganisateursByRegions(organisateurs, organisateurRegions, selectedComites),
    [organisateurs, organisateurRegions, selectedComites]
  );

  const handleComitesChange = (next: string[]) => {
    setSelectedComites(next);
    // L'organisateur choisi n'appartient plus aux comités sélectionnés : on le retire
    if (
      selectedOrganisateur &&
      !filterOrganisateursByRegions([selectedOrganisateur], organisateurRegions, next).length
    ) {
      setSelectedOrganisateur("");
    }
  };

  const handleReset = () => {
    setSearchQuery("");
    setSelectedLocation("");
    setSelectedDiscipline("");
    setSelectedNiveaux([]);
    setSelectedOrganisateur("");
    setSelectedComites([]);
    setStartDate("");
    setEndDate("");
    setShowAvailableOnly(false);
    setShowPast(false);
  };

  // L'état vide de la page n'a pas accès aux champs : il demande la même remise à zéro,
  // qui repasse par l'effet ci-dessus (liste filtrée et URL).
  useEffect(() => {
    if (resetSignal) handleReset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  return (
    <div className="border p-4 sm:p-6 rounded-lg shadow-lg bg-white mb-4 sm:mb-6">
      {/* Barre de recherche, comité régional puis organisateur (dépendant du comité) */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap gap-3 sm:gap-4 mb-4 sm:mb-6">
        <div className="w-full lg:w-auto lg:flex-1">
          <label htmlFor="search-input" className="sr-only">Rechercher une formation</label>
          <input
            id="search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher une formation..."
            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 placeholder-gray-400"
          />
        </div>
        <div className="w-full sm:flex-1 lg:flex-none lg:w-72">
          <MultiSelect
            id="comite-select"
            label="Comité régional organisateur"
            placeholder="Comité régional organisateur"
            options={comites}
            value={selectedComites}
            onChange={handleComitesChange}
            buttonClassName="px-3 sm:px-4 py-2.5 sm:py-3 min-h-[44px] rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
            adornment={
              <InfoTooltip
                label="À propos du filtre par comité régional organisateur"
                text={COMITE_TOOLTIP}
              />
            }
          />
        </div>
        <div className="w-full sm:flex-1 lg:flex-none lg:w-64">
          <label htmlFor="organisateur-select" className="sr-only">Filtrer par organisateur</label>
          <select
            id="organisateur-select"
            value={selectedOrganisateur}
            onChange={(e) => setSelectedOrganisateur(e.target.value)}
            className="w-full px-3 sm:px-4 py-2.5 sm:py-3 min-h-[44px] rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
          >
            <option value="">
              {selectedComites.length ? "Tous les organisateurs de ces comités" : "Tous les organisateurs"}
            </option>
            {availableOrganisateurs.map((organisateur) => (
              <option key={organisateur} value={organisateur}>
                {organisateur}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Autres filtres */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 sm:gap-4 mb-4 sm:mb-6">
        <div>
          <label htmlFor="location-select" className="sr-only">Filtrer par lieu</label>
          <select
            id="location-select"
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="w-full px-3 sm:px-4 py-2.5 sm:py-2.5 min-h-[44px] rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
          >
            <option value="">Tous les lieux</option>
            {locations.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="discipline-select" className="sr-only">Filtrer par discipline</label>
          <select
            id="discipline-select"
            value={selectedDiscipline}
            onChange={(e) => setSelectedDiscipline(e.target.value)}
            className="w-full px-3 sm:px-4 py-2.5 sm:py-2.5 min-h-[44px] rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
          >
            <option value="">Toutes les disciplines</option>
            {disciplines.map((discipline) => (
              <option key={discipline} value={discipline}>
                {discipline}
              </option>
            ))}
          </select>
        </div>

        {/* Entre 640 et 1279px, niveau et dates prennent chacun toute la largeur :
            deux champs date ne tiennent pas dans une demi-colonne */}
        <div className="sm:col-span-2 xl:col-span-1">
          <MultiSelect
            id="niveau-select"
            label="Niveau de stage"
            placeholder="Tous les niveaux"
            options={niveaux}
            value={selectedNiveaux}
            onChange={setSelectedNiveaux}
            buttonClassName="px-3 sm:px-4 py-2.5 sm:py-2.5 min-h-[44px] rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
          />
        </div>

        <div className="flex flex-col gap-2 sm:col-span-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1">
              <label htmlFor="start-date" className="sr-only">Date de début</label>
              <input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Date de début"
                className="w-full px-3 sm:px-4 py-2.5 sm:py-2.5 min-h-[44px] rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              />
            </div>
            <div className="flex-1">
              <label htmlFor="end-date" className="sr-only">Date de fin</label>
              <input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="Date de fin"
                className="w-full px-3 sm:px-4 py-2.5 sm:py-2.5 min-h-[44px] rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Options supplémentaires et bouton reset */}
      <div className="flex flex-col sm:flex-row border-t pt-3 sm:pt-4 text-sm sm:text-base text-neutral-dark">
        <div className="flex-1 space-y-2 sm:space-y-3">
          <label className="flex items-center space-x-2 sm:space-x-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={showAvailableOnly}
              onChange={(e) => setShowAvailableOnly(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 transition-colors cursor-pointer"
            />
            <span className="group-hover:text-gray-900 transition-colors">
              Places disponibles uniquement
            </span>
          </label>

          <label className="flex items-center space-x-2 sm:space-x-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={showPast}
              onChange={(e) => setShowPast(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 transition-colors cursor-pointer"
            />
            <span className="group-hover:text-gray-900 transition-colors">
              Inclure les formations passées (à partir du 22 octobre 2024)
            </span>
          </label>
        </div>
        
        <button
          onClick={handleReset}
          className="mt-3 sm:mt-0 px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors duration-200 flex items-center gap-2 text-gray-600 self-end"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          Réinitialiser les filtres
        </button>
      </div>
    </div>
  );
}