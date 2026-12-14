import { format } from 'date-fns';
import type { Formation } from '@/types/formation';

/**
 * Règles communes à la liste (serveur et navigateur), au sitemap et à la fiche pour
 * décider si une formation est « en ligne » et « à venir ».
 *
 * Les dates de formation sont des jours du calendrier (colonne @db.Date) sérialisés
 * à minuit UTC : on les compare en chaînes AAAA-MM-JJ, jamais en instants, sinon
 * le fuseau du visiteur décale le jour.
 */

/** Marge laissée à une formation absente de la dernière synchronisation (sync quotidienne). */
export const ONLINE_GRACE_HOURS = 36;

/** Jour calendaire AAAA-MM-JJ d'une date de formation. */
export function formationDay(date: string): string {
  return date.slice(0, 10);
}

/** Jours calendaires d'une formation, triés et sans valeur vide. */
export function formationDays(formation: Pick<Formation, 'dates'>): string[] {
  return formation.dates.filter(Boolean).map(formationDay).sort();
}

/** Aujourd'hui dans le fuseau courant (celui du visiteur dans le navigateur). */
export function localToday(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd');
}

/** Aujourd'hui en UTC, pour le serveur (les dates sont stockées à minuit UTC). */
export function utcToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Dernière synchronisation déduite de la liste elle-même : max(lastSeenAt).
 * On se cale sur le dernier sync et non sur maintenant : un sync raté ne masque rien.
 */
export function latestSeenAt(formations: Pick<Formation, 'lastSeenAt'>[]): string | null {
  let latest: string | null = null;
  let latestTime = -Infinity;
  for (const { lastSeenAt } of formations) {
    const time = new Date(lastSeenAt).getTime();
    if (time > latestTime) {
      latestTime = time;
      latest = lastSeenAt;
    }
  }
  return latest;
}

/** Vue par la dernière synchronisation (à ONLINE_GRACE_HOURS près). Sans sync connu, on ne présume rien. */
export function isSeenAtLastSync(
  formation: Pick<Formation, 'lastSeenAt'>,
  lastSync: string | Date | null | undefined
): boolean {
  if (!lastSync) return true;
  const threshold = new Date(lastSync).getTime() - ONLINE_GRACE_HOURS * 60 * 60 * 1000;
  return new Date(formation.lastSeenAt).getTime() >= threshold;
}

/** Au moins une date aujourd'hui ou plus tard. */
export function hasUpcomingDate(formation: Pick<Formation, 'dates'>, today: string): boolean {
  return formation.dates.some((date) => Boolean(date) && formationDay(date) >= today);
}

/**
 * Formation à venir qui n'apparaît plus sur le site FFCAM (annulée, fermée ou retirée) :
 * masquée de la liste et du sitemap, sa fiche reste accessible par lien direct.
 * Les formations passées ne sont jamais concernées : l'historique reste complet.
 */
export function isWithdrawnFromFfcam(
  formation: Pick<Formation, 'dates' | 'lastSeenAt'>,
  lastSync: string | Date | null | undefined,
  today: string
): boolean {
  return hasUpcomingDate(formation, today) && !isSeenAtLastSync(formation, lastSync);
}

/**
 * À venir : une date à venir, ou aucune date reconnue mais encore en ligne
 * (affichée « Dates à confirmer »).
 */
export function isUpcomingFormation(
  formation: Pick<Formation, 'dates' | 'lastSeenAt'>,
  lastSync: string | Date | null | undefined,
  today: string
): boolean {
  if (hasUpcomingDate(formation, today)) return true;
  return formation.dates.filter(Boolean).length === 0 && isSeenAtLastSync(formation, lastSync);
}
