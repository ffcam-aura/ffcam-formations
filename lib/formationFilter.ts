import { Filters } from "@/hooks/userFormationsFilter";
import { Formation } from "@/types/formation";
import { filterFormationsByRegions } from "@/lib/regions";
import { filterFormationsByNiveaux } from "@/lib/niveaux";
import { formationDays, isUpcomingFormation, latestSeenAt, localToday } from "@/lib/formationVisibility";

/**
 * Filtre par période sur des jours calendaires AAAA-MM-JJ (comparables en chaînes) :
 * aucun fuseau n'entre en jeu. Une borne seule suffit.
 *
 * Pour 80 % des formations, seules les bornes d'une plage continue sont stockées
 * (« Du 17/03 au 19/03 »), et tout le site les affiche du premier au dernier jour :
 * une formation correspond si cette étendue a au moins un jour dans la période.
 */
export function matchesDateRange(formation: Pick<Formation, 'dates'>, startDate: string, endDate: string): boolean {
  if (!startDate && !endDate) return true;
  const days = formationDays(formation);
  if (days.length === 0) return false;
  const first = days[0];
  const last = days[days.length - 1];
  return (!startDate || last >= startDate) && (!endDate || first <= endDate);
}

/** Options d'une liste déroulante, triées, en gardant la valeur choisie (venue de l'URL) même sans formation. */
export function selectOptions(values: string[], selected: string): string[] {
  const options = new Set(values.filter(Boolean));
  if (selected) options.add(selected);
  return Array.from(options).sort((a, b) => a.localeCompare(b, 'fr'));
}

export function formatFilters(formations: Formation[], filters: Filters): Formation[] {
  // Jour du visiteur, et dernier sync lu sur la liste elle-même (même règle que le serveur)
  const today = localToday();
  const lastSync = latestSeenAt(formations);

  // Même fonction que pour les alertes : page et notifications filtrent pareil
  const parComiteEtNiveau = filterFormationsByNiveaux(
    filterFormationsByRegions(formations, filters.comites),
    filters.niveaux
  );
  return parComiteEtNiveau.filter((formation) => {
    // Recherche par titre ou description
    const matchesSearchQuery = filters.searchQuery
      ? formation.titre.toLowerCase().includes(filters.searchQuery.toLowerCase()) ||
        formation.informationStagiaire.toLowerCase().includes(filters.searchQuery.toLowerCase())
      : true;

    // Filtrer par lieu
    const matchesLocation = filters.location ? formation.lieu === filters.location : true;

    // Filtrer par discipline
    const matchesDiscipline = filters.discipline ? formation.discipline === filters.discipline : true;

    // Filtrer par organisateur
    const matchesOrganisateur = filters.organisateur ? formation.organisateur === filters.organisateur : true;

    const isInDateRange = matchesDateRange(formation, filters.startDate, filters.endDate);

    // Filtrer par disponibilité des places
    const hasAvailablePlaces = filters.availableOnly
      ? formation.placesRestantes === null || formation.placesRestantes > 0
      : true;

    // Formations passées : seulement sur demande. Une formation sans date reconnue
    // mais encore en ligne compte comme à venir (« Dates à confirmer »).
    const shouldShowFormation = filters.showPastFormations || isUpcomingFormation(formation, lastSync, today);

    return (
      matchesSearchQuery &&
      matchesLocation &&
      matchesDiscipline &&
      matchesOrganisateur &&
      isInDateRange &&
      hasAvailablePlaces &&
      shouldShowFormation
    );
  });
}

/** Tri par premier jour ; les formations sans date reconnue vont en fin de liste dans les deux sens. */
function compareByFirstDay(direction: 1 | -1) {
  return (a: Formation, b: Formation) => {
    const dayA = formationDays(a)[0];
    const dayB = formationDays(b)[0];
    if (!dayA || !dayB) return (dayA ? 0 : 1) - (dayB ? 0 : 1);
    return dayA === dayB ? 0 : (dayA < dayB ? -direction : direction);
  };
}

export function sortFormations(formations: Formation[], option: string): Formation[] {
  const sorted = [...formations];

  switch (option) {
    case 'date':
      return sorted.sort(compareByFirstDay(-1));

    case 'date-asc':
      return sorted.sort(compareByFirstDay(1));

    case 'publication-date':
      return sorted.sort((a, b) => {
        const publicationDateA = new Date(a.firstSeenAt || 0);
        const publicationDateB = new Date(b.firstSeenAt || 0);
        return publicationDateB.getTime() - publicationDateA.getTime();
      });

    case 'price':
      return sorted.sort((a, b) => (a.tarif || 0) - (b.tarif || 0));

    case 'price-desc':
      return sorted.sort((a, b) => (b.tarif || 0) - (a.tarif || 0));

    case 'title':
      return sorted.sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));

    case 'location':
      return sorted.sort((a, b) => a.lieu.localeCompare(b.lieu, 'fr'));

    default:
      return sorted;
  }
}
