import { useState, useMemo } from 'react';
import { Formation } from "@/types/formation";
import { formatFilters, sortFormations } from '@/lib/formationFilter';

export type Filters = {
  searchQuery: string;
  location: string;
  discipline: string;
  /** Niveaux de stage (voir lib/niveaux) ; vide = tous. */
  niveaux: string[];
  organisateur: string;
  /** Codes région (INSEE) des comités organisateurs ; vide = tous. */
  comites: string[];
  startDate: string;
  endDate: string;
  availableOnly: boolean;
  showPastFormations: boolean;
};

export const defaultFilters: Filters = {
  searchQuery: "",
  location: "",
  discipline: "",
  niveaux: [],
  organisateur: "",
  comites: [],
  startDate: "",
  endDate: "",
  availableOnly: false,
  showPastFormations: false,
};

export function useFormationFilters(formations: Formation[], sortOption: string) {
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  // Valeur dérivée : calculée au rendu (react-hooks/set-state-in-effect), sans
  // passer par un état intermédiaire non filtré.
  const filteredFormations = useMemo(
    () => sortFormations(formatFilters(formations, filters), sortOption),
    [formations, filters, sortOption]
  );

  return {
    filters,
    setFilters,
    filteredFormations
  };
}