import * as cheerio from 'cheerio';
import type { Cheerio } from 'cheerio';
import type { AnyNode } from 'domhandler';
import type { FormationDocument } from '@/types/formation';
import { logger } from '@/lib/logger';


/**
 * Cette fonction prend une chaîne de texte en entrée, supprime les espaces multiples et les tabulations,
 * puis vérifie si une partie du texte est répétée (par exemple, si un organisateur est mentionné deux fois de suite).
 * Si une répétition est détectée, la fonction retourne la partie unique du texte. Sinon, elle renvoie le texte nettoyé.
 * 
 * @param text - La chaîne de texte à analyser (peut contenir des répétitions et des espaces superflus).
 * @returns La chaîne de texte sans doublons ni espaces multiples.
 */
export function parseOrganisateur(text: string): string {
    const cleanedText = text.replace(/\s+/g, ' ').trim();

    const duplicatePattern = new RegExp(`^(.+?)\\s+\\1$`);
    const match = cleanedText.match(duplicatePattern);

    if (match) {
        return match[1];
    }

    return cleanedText;
}


// Fonction pour extraire un texte en fonction d'un label
export function extractText(el: Cheerio<AnyNode>, label: string): string {
    return el.find(`label:contains("${label}:")`).parent().text()
        .replace(`${label}:`, '').trim();
}

// Fonction pour parser des documents à partir de liens PDF dans une formation
export function parseDocuments($formation: Cheerio<AnyNode>): FormationDocument[] {
    const documents: FormationDocument[] = [];

    $formation.find('a[href^="/export/pdf/"]').each((_, element) => {
        const $link = cheerio.load(element);
        const url = $link('a').attr('href') || '';
        const nom = $link('a').text().trim().replace('PDF : ', '');

        if (url && nom) {
            let type = 'inscription';
            if (url.includes('cursus') || nom.toLowerCase().includes('cursus')) {
                type = 'cursus';
            }

            documents.push({
                type,
                nom,
                url: `https://www.ffcam.fr${url}`
            });
        }
    });

    return documents;
}

// Map plutôt qu'objet : un mot comme « constructor » ne doit pas passer pour un mois
const MONTHS = new Map<string, number>([
    ['janvier', 1], ['janv', 1], ['jan', 1],
    ['fevrier', 2], ['fevr', 2], ['fev', 2],
    ['mars', 3],
    ['avril', 4], ['avr', 4],
    ['mai', 5],
    ['juin', 6],
    ['juillet', 7], ['juil', 7],
    ['aout', 8],
    ['septembre', 9], ['sept', 9], ['sep', 9],
    ['octobre', 10], ['oct', 10],
    ['novembre', 11], ['nov', 11],
    ['decembre', 12], ['dec', 12],
]);

// Mots qui relient deux jours d'une même énumération (« 5 et 6 ou 19 au 20 »)
const SEPARATOR_WORDS = new Set(['et', 'ou', 'au', 'a']);

// Dans l'ordre : date numérique (année facultative, « 09/01 2027 » compris), année seule,
// jour seul (« 1er » compris, pas « 16h »), mot, séparateur, point d'abréviation, autre.
const DATE_TOKEN = /(?<!\d)(\d{1,2})\/(\d{1,2})(?:(?:\/|\s+)(\d{4}))?(?![\d/])|\b(20\d{2})\b|\b(\d{1,2})(?:er)?\b(?!\/)|([a-z]+)|([,&+\-–])|(\.)|(\S)/g;

type DateItem = { day: number; month: number; year?: number };

const monthDay = (item: DateItem) => item.month * 100 + item.day;

/** Année la plus proche de la date de référence, pour une date écrite sans année nulle part. */
function nearestYear(item: DateItem, reference: Date): number {
    const refYear = reference.getUTCFullYear();
    const distance = (year: number) => Math.abs(Date.UTC(year, item.month - 1, item.day) - reference.getTime());
    return [refYear - 1, refYear, refYear + 1].reduce((best, year) => (distance(year) < distance(best) ? year : best));
}

/** Complète les années manquantes en supposant les dates écrites dans l'ordre chronologique. */
function fillMissingYears(items: DateItem[], reference: Date): void {
    const explicitYears = items.map((item) => item.year);

    // « 16 - 17 janvier et 6 février 2027 », « Du 28/12 au 02/01/2027 » : année écrite plus loin
    items.forEach((item, i) => {
        if (item.year !== undefined) return;
        const j = explicitYears.findIndex((year, k) => k > i && year !== undefined);
        if (j === -1) return;
        item.year = explicitYears[j]! - (monthDay(item) > monthDay(items[j]) ? 1 : 0);
    });

    // Après la dernière année écrite, ou aucune année dans le texte
    items.forEach((item, i) => {
        if (item.year !== undefined) return;
        const previous = items[i - 1];
        item.year = previous?.year !== undefined
            ? previous.year + (monthDay(item) < monthDay(previous) ? 1 : 0)
            : nearestYear(item, reference);
    });
}

function isRealDate({ day, month, year }: DateItem): boolean {
    if (year === undefined || month < 1 || month > 12 || day < 1) return false;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Extrait les jours cités dans le champ « Dates » d'une formation, au format JJ/MM/AAAA,
 * triés et sans doublon. Une plage « Du X au Y » donne ses deux bornes, comme avant.
 *
 * Formats relevés sur le site FFCAM : « Du 17/03/2027 au 19/03/2027 », « Le 06/02/2027 »,
 * « 5, 6, 19 et 20 juin 2027 », « 16 - 17 janvier et 6 février 2027 »,
 * « Du 17-19/03/2027 et 29/03-01/04/2027 », « 09/01 2027 et 10/01/2027 »,
 * « deux jours parmis 16/01 17/01 06/02 ou 07/02 » (sans année).
 *
 * @param reference date de la synchronisation, pour une date écrite sans année
 */
export function parseDates(datesText: string, reference: Date = new Date()): string[] {
    const text = (datesText ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    const items: DateItem[] = [];
    let pendingDays: number[] = []; // « 5, 6, 19 et 20 » en attente de leur mois
    let lastGroup: DateItem[] = []; // dates créées par le dernier mois ou la dernière date, pour une année qui suit
    let afterSeparator = false;

    const reset = () => {
        pendingDays = [];
        lastGroup = [];
        afterSeparator = false;
    };

    for (const [, numDay, numMonth, numYear, year, day, word, separator, dot] of text.matchAll(DATE_TOKEN)) {
        if (numDay) {
            const month = Number(numMonth);
            const explicitYear = numYear ? Number(numYear) : undefined;
            // « les 16 et 17/01/2027 », « 17-19/03/2027 » : les jours seuls partagent ce mois
            const days = afterSeparator ? [...pendingDays, Number(numDay)] : [Number(numDay)];
            const group = days.map((d) => ({ day: d, month, year: explicitYear }));
            items.push(...group);
            reset();
            lastGroup = group;
        } else if (year) {
            lastGroup.filter((item) => item.year === undefined).forEach((item) => { item.year = Number(year); });
            reset();
        } else if (day) {
            pendingDays.push(Number(day));
            lastGroup = [];
            afterSeparator = false;
        } else if (word && MONTHS.has(word)) {
            const month = MONTHS.get(word)!;
            const group = afterSeparator ? [] : pendingDays.map((d) => ({ day: d, month }));
            items.push(...group);
            reset();
            lastGroup = group;
        } else if ((word && SEPARATOR_WORDS.has(word)) || separator) {
            lastGroup = [];
            afterSeparator = true;
        } else if (!dot) {
            // « Sur 2 séquences », « 16h », « soir » : un nombre isolé n'est pas un jour
            reset();
        }
    }

    fillMissingYears(items, reference);

    const keys = new Set(
        items.filter(isRealDate).map(({ day, month, year }) =>
            `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
    );
    return [...keys].sort().map((key) => {
        const [year, month, day] = key.split('-');
        return `${day}/${month}/${year}`;
    });
}

// Fonction pour parser les tarifs (« 150€ », « 2.5€ », « 2,50 € »)
export function parseTarif(tarifText: string): number {
    const match = tarifText.match(/(\d+(?:[.,]\d+)?)/);
    return match ? parseFloat(match[1].replace(',', '.')) : 0;
}

// Fonction pour décrypter une adresse email encodée
export function getDecryptedEmailFromCharCodeArray(charCodes: number[]): string {
    const email = String.fromCharCode(...charCodes);
    const emailRegex = /mailto:([^"]+)/;
    const match = email.match(emailRegex);
    if (match && match[1]) {
        return match[1];
    }
    throw new Error("Impossible de trouver l'adresse email.");
}

// Fonction pour extraire et décrypter l'email
export function parseEmail($formation: Cheerio<AnyNode>): string | null {
    const scriptContent = $formation.find('script').text();

    const charCodeMatch = scriptContent.match(/String\.fromCharCode\((.*?)\)/);
    if (charCodeMatch) {
        const charCodes = charCodeMatch[1]
            .split(',')
            .map(code => parseInt(code.trim(), 10));

        try {
            return getDecryptedEmailFromCharCodeArray(charCodes);
        } catch (error) {
            logger.debug('Error decrypting email', {
                error: error instanceof Error ? error.message : String(error)
            });
            return null;
        }
    }

    const emailMatch = scriptContent.match(/mailto:(.*?)"/);
    return emailMatch ? emailMatch[1] : null;
}


export const formatName = (name: string): string => {
    if (!name) return '';
    
    return name
      .toLowerCase()
      .split(/[\s-]+/)
      .map(part => 
        part
          .split('\'')
          .map(subPart => subPart.charAt(0).toUpperCase() + subPart.slice(1))
          .join('\'')
      )
      .join(name.includes('-') ? '-' : ' ');
  };