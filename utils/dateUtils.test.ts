import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { formatDateRange, formatFullDateRange } from './dateUtils';

// Dates de formation : jours du calendrier sérialisés à minuit UTC par l'API.
// Aux Antilles (UTC-4), new Date() les plaçait la veille au soir : « 5 févr. » pour un stage du 6.
describe.each(['Europe/Paris', 'America/Guadeloupe', 'UTC'])('affichage des dates (TZ=%s)', (tz) => {
  const originalTz = process.env.TZ;
  beforeEach(() => { process.env.TZ = tz; });
  afterEach(() => { process.env.TZ = originalTz; });

  const iso = (day: string) => `${day}T00:00:00.000Z`;

  it('affiche le bon jour pour une date seule', () => {
    expect(formatDateRange([iso('2027-02-06')], 'short')).toBe('6 févr.');
    expect(formatDateRange([iso('2027-06-05')], 'long')).toBe('5 juin');
  });

  it('affiche une plage dans le même mois', () => {
    expect(formatDateRange([iso('2027-03-17'), iso('2027-03-19')], 'long')).toBe('17-19 mars');
  });

  it('affiche une plage à cheval sur deux mois, au premier du mois', () => {
    expect(formatDateRange([iso('2027-03-29'), iso('2027-04-01')], 'long')).toBe('29 mars - 1 avril');
  });

  it('trie les dates avant de choisir les bornes', () => {
    expect(formatDateRange([iso('2027-04-22'), iso('2027-03-17')], 'short')).toBe('17 mars - 22 avr.');
  });

  it('formate la plage complète de la fiche', () => {
    expect(formatFullDateRange([iso('2027-02-06'), iso('2027-02-08')])).toBe('Du 6 février 2027 au 8 février 2027');
    expect(formatFullDateRange([iso('2027-01-01')])).toBe('1 janvier 2027');
  });

  it('annonce des dates à confirmer quand aucune date n’est reconnue', () => {
    expect(formatDateRange([])).toBe('Dates à confirmer');
    expect(formatFullDateRange([])).toBe('Dates à confirmer');
  });
});
