import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { formationDays } from '@/lib/formationVisibility';

/**
 * Jour d'une formation en date locale. Les dates de formation sont des jours du
 * calendrier sérialisés à minuit UTC : new Date() les décalerait d'un jour à l'ouest
 * de Greenwich (Antilles, Guyane). parseISO('AAAA-MM-JJ') donne minuit local du même jour.
 */
function toLocalDay(day: string): Date {
  return parseISO(day);
}

/**
 * Format a date range for display
 * @param dates Array of date strings
 * @param formatType 'short' for abbreviated month names, 'long' for full month names
 * @returns Formatted date range string
 */
export function formatDateRange(dates: string[], formatType: 'short' | 'long' = 'short'): string {
  const days = formationDays({ dates: dates ?? [] });
  if (days.length === 0) return 'Dates à confirmer';

  const firstDate = toLocalDay(days[0]);
  const lastDate = toLocalDay(days[days.length - 1]);

  const monthFormat = formatType === 'short' ? 'MMM' : 'MMMM';

  if (days[0] === days[days.length - 1]) {
    return format(firstDate, `d ${monthFormat}`, { locale: fr });
  }

  // Si même mois et année
  if (firstDate.getMonth() === lastDate.getMonth() && firstDate.getFullYear() === lastDate.getFullYear()) {
    return `${format(firstDate, 'd')}-${format(lastDate, `d ${monthFormat}`, { locale: fr })}`;
  }

  // Mois différents
  return `${format(firstDate, `d ${monthFormat}`, { locale: fr })} - ${format(lastDate, `d ${monthFormat}`, { locale: fr })}`;
}

/**
 * Format a single date for display
 * @param dateString Date string to format
 * @param formatString Optional format string (default: 'd MMMM yyyy')
 * @returns Formatted date string
 */
export function formatDate(dateString: string, formatString: string = 'd MMMM yyyy'): string {
  try {
    const date = parseISO(dateString);
    return format(date, formatString, { locale: fr });
  } catch {
    return 'Date invalide';
  }
}

/**
 * Format a full date range with "Du X au Y" format
 * @param dates Array of date strings
 * @returns Formatted date range string with "Du" and "au"
 */
export function formatFullDateRange(dates: string[]): string {
  const days = formationDays({ dates: dates ?? [] });
  if (days.length === 0) return 'Dates à confirmer';

  const formatDay = (day: string) => format(toLocalDay(day), 'd MMMM yyyy', { locale: fr });
  if (days[0] === days[days.length - 1]) return formatDay(days[0]);

  return `Du ${formatDay(days[0])} au ${formatDay(days[days.length - 1])}`;
}

/**
 * Parse and validate a date string
 * @param dateString Date string to parse
 * @returns Date object or null if invalid
 */
export function parseFormationDate(dateString: string): Date | null {
  try {
    const date = parseISO(dateString);
    return isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

/**
 * Check if a date string is valid
 * @param dateString Date string to validate
 * @returns boolean indicating if date is valid
 */
export function isValidDate(dateString: string): boolean {
  return parseFormationDate(dateString) !== null;
}