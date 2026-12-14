import { Formation } from '@/types/formation';

/**
 * Check if a formation has limited places (3 or less)
 * @param formation Formation object
 * @returns boolean indicating if formation is urgent
 */
export function isUrgentFormation(formation: Formation): boolean {
  return formation.placesRestantes !== null &&
         formation.placesRestantes > 0 &&
         formation.placesRestantes <= 3;
}

/**
 * Check if a formation is complete (no places left)
 * @param formation Formation object
 * @returns boolean indicating if formation is complete
 */
export function isCompleteFormation(formation: Formation): boolean {
  return formation.placesRestantes === 0;
}
