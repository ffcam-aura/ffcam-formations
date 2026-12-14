import { describe, it, expect } from 'vitest';
import * as cheerio from 'cheerio';
import { extractText, formatName, getDecryptedEmailFromCharCodeArray, parseDates, parseDocuments, parseOrganisateur, parseTarif } from './formation-parser';
import type { AnyNode } from 'domhandler';

describe('Formation data parser', () => {
  it('should remove duplicated organizer names', () => {
    const testCases = [
      {
        input: "COMITE DEPARTEMENTAL SAVOIE COMITE DEPARTEMENTAL SAVOIE",
        expected: "COMITE DEPARTEMENTAL SAVOIE"
      },
      {
        input: "CLUB ALPIN FRANCAIS SAINT ETIENNE",
        expected: "CLUB ALPIN FRANCAIS SAINT ETIENNE"
      },
      {
        input: "COMITE REGIONAL AUVERGNE-RHONE-ALPES    COMITE REGIONAL AUVERGNE-RHONE-ALPES",
        expected: "COMITE REGIONAL AUVERGNE-RHONE-ALPES"
      },
      {
        // Avec tabulations
        input: "CLUB ALPIN FRANCAIS GRENOBLE\t\tCLUB ALPIN FRANCAIS GRENOBLE",
        expected: "CLUB ALPIN FRANCAIS GRENOBLE"
      },
      {
        // Textes différents
        input: "CLUB ALPIN FRANCAIS PARIS    CLUB ALPIN FRANCAIS MARSEILLE",
        expected: "CLUB ALPIN FRANCAIS PARIS CLUB ALPIN FRANCAIS MARSEILLE"
      },
      {
        // Avec espaces superflus
        input: "  CLUB   ALPIN   FRANCAIS      CLUB   ALPIN   FRANCAIS  ",
        expected: "CLUB ALPIN FRANCAIS"
      }
    ];

    testCases.forEach(({ input, expected }) => {
      expect(parseOrganisateur(input)).toBe(expected);
    });
  });
  
  it('should correctly parse organisateur from HTML', () => {
    const html = `
      <div class="ffcam-formation">
        <div class="col2">
          <p>
            <label>Organisateur: </label>
            COMITE DEPARTEMENTAL SAVOIE COMITE DEPARTEMENTAL SAVOIE
          </p>
        </div>
      </div>
    `;
  
    const $ = cheerio.load(html);
    const organisateurText = $('.ffcam-formation p')
      .contents() // Get all nodes including text nodes
      .filter(function(this: AnyNode) {
        return this.type === 'text';
      })
      .text()
      .trim();

    const parsedOrganisateur = parseOrganisateur(organisateurText);

    expect(parsedOrganisateur).toBe("COMITE DEPARTEMENTAL SAVOIE");
  });

  it('should handle empty or invalid input', () => {
    expect(parseOrganisateur("")).toBe("");
    expect(parseOrganisateur("   ")).toBe("");
    expect(parseOrganisateur("\t\t")).toBe("");
  });
});

describe('formatName', () => {
  it('should handle basic names', () => {
    expect(formatName('jean dupont')).toBe('Jean Dupont');
    expect(formatName('MARIE CLAIRE')).toBe('Marie Claire');
    expect(formatName('pIeRrE dUpOnT')).toBe('Pierre Dupont');
  });

  it('should handle hyphenated names', () => {
    expect(formatName('jean-pierre')).toBe('Jean-Pierre');
    expect(formatName('MARIE-CLAIRE')).toBe('Marie-Claire');
  });

  it('should handle empty or invalid inputs', () => {
    expect(formatName('')).toBe('');
    expect(formatName(undefined as unknown as string)).toBe('');
    expect(formatName(null as unknown as string)).toBe('');
  });

  it('should handle multiple spaces and special characters', () => {
    expect(formatName('jean  pierre')).toBe('Jean Pierre');
    expect(formatName('o\'neil')).toBe('O\'Neil');
    expect(formatName('jean    paul')).toBe('Jean Paul');
  });
});

describe('parseOrganisateur', () => {
  it('should remove duplicate text', () => {
    expect(parseOrganisateur('Club Alpin Club Alpin')).toBe('Club Alpin');
    expect(parseOrganisateur('FFCAM FFCAM')).toBe('FFCAM');
  });

  it('should clean whitespace', () => {
    expect(parseOrganisateur('  Club   Alpin  ')).toBe('Club Alpin');
    expect(parseOrganisateur('FFCAM\t\tFFCAM')).toBe('FFCAM');
  });

  it('should handle non-duplicate text', () => {
    expect(parseOrganisateur('Club Alpin Français')).toBe('Club Alpin Français');
    expect(parseOrganisateur('FFCAM Lyon')).toBe('FFCAM Lyon');
  });
});

describe('parseDates', () => {
  it('should extract dates in DD/MM/YYYY format', () => {
    expect(parseDates('Date: 01/01/2024')).toEqual(['01/01/2024']);
    expect(parseDates('Du 01/01/2024 au 02/01/2024')).toEqual(['01/01/2024', '02/01/2024']);
    expect(parseDates('Pas de date')).toEqual([]);
  });

  it('should handle multiple dates with extra text', () => {
    const text = 'Formation du 01/01/2024 au 02/01/2024, rattrapage le 03/01/2024';
    expect(parseDates(text)).toEqual(['01/01/2024', '02/01/2024', '03/01/2024']);
  });

  // Textes réels du champ « Dates » de ffcam.fr/les-formations.html (relevés le 14/12/2026).
  // Les sept premiers ne donnaient aucune date : formations absentes de la liste par défaut.
  describe('formats réels de la page FFCAM', () => {
    const syncDu14Decembre = new Date('2026-12-14T04:00:00.000Z');
    const cas: [reference: string, texte: string, attendu: string[]][] = [
      ['2027ESESINI27704', '5, 6, 19 et 20 juin 2027', ['05/06/2027', '06/06/2027', '19/06/2027', '20/06/2027']],
      ['2027ESESINI93703', '10, 11, 17, 18 avril 2027', ['10/04/2027', '11/04/2027', '17/04/2027', '18/04/2027']],
      ['2027SNRQRIN84702', 'visio le 22 janv + 25 et 26 janv 2027', ['22/01/2027', '25/01/2027', '26/01/2027']],
      ['2027ESESINI75705', '16 - 17 janvier et 6 février 2027', ['16/01/2027', '17/01/2027', '06/02/2027']],
      ['2027ESESRIN27702', '5 et 6 ou 19 et 20 juin 2027', ['05/06/2027', '06/06/2027', '19/06/2027', '20/06/2027']],
      ['2027ESESRIN24701', 'deux jours parmis 16/01 17/01 06/02 ou 07/02', ['16/01/2027', '17/01/2027', '06/02/2027', '07/02/2027']],
      // Dates partielles : la date de début était fausse
      ['2027SNSMPSP84701', 'Du 17-19/03/2027 et 29/03-01/04/2027 ou 19-22/04/2027',
        ['17/03/2027', '19/03/2027', '29/03/2027', '01/04/2027', '19/04/2027', '22/04/2027']],
      ['2027SNSMPSP84702', 'Du 23/03 au 25/03/2027 et 29/03-01/04 ou 19-22/04/2027',
        ['23/03/2027', '25/03/2027', '29/03/2027', '01/04/2027', '19/04/2027', '22/04/2027']],
      ['2027ESESINI44703', '09/01 2027 et 10/01/2027 20/03/2027', ['09/01/2027', '10/01/2027', '20/03/2027']],
      ['2027ESESINI24701', 'les 16 et 17/01/2027 et le 07/02/2027', ['16/01/2027', '17/01/2027', '07/02/2027']],
      ['2027ALALINI84703', 'Sur 2 séquences : les 03 et 04 mai 2027, puis du 28/05/2027 au 30/05/2027',
        ['03/05/2027', '04/05/2027', '28/05/2027', '30/05/2027']],
      // Formats déjà reconnus : inchangés (heures ignorées)
      ['format courant', 'Du 17/03/2027 au 19/03/2027', ['17/03/2027', '19/03/2027']],
      ['format courant', 'Le 06/02/2027', ['06/02/2027']],
      ['2027SNSMINI84703', 'Du 26/01/2027 16h au 30/01/2027 16h', ['26/01/2027', '30/01/2027']],
      ['2027ALALINI75701', 'Du 31/05/2027 18H au 05/06/2027 18H', ['31/05/2027', '05/06/2027']],
      ['2027FCFCUFC28702', 'Le 16/01/2027 9h-14h', ['16/01/2027']],
      ['2027SNSNPPE84711', 'Du 08/01/2027 soir au 10/01/2027', ['08/01/2027', '10/01/2027']],
      ['2027ESESINI44705', '09/01/2027 10/01/2027 & 17/01/2027', ['09/01/2027', '10/01/2027', '17/01/2027']],
      ['2027ESESINI93702', '30/01/2027, 31/01/2027 et 14/02/2027', ['30/01/2027', '31/01/2027', '14/02/2027']],
      ['2027ESESINI28702', 'Le 09/01/2027 et du 23/01/2027 au 24/01/2027', ['09/01/2027', '23/01/2027', '24/01/2027']],
    ];

    it.each(cas)('%s : « %s »', (_reference, texte, attendu) => {
      expect(parseDates(texte, syncDu14Decembre)).toEqual(attendu);
    });
  });

  it("déduit l'année d'une date sans année de la prochaine année écrite, même à cheval sur deux ans", () => {
    expect(parseDates('Du 28/12 au 02/01/2027')).toEqual(['28/12/2026', '02/01/2027']);
    expect(parseDates('du 30 décembre au 2 janvier 2027')).toEqual(['30/12/2026', '02/01/2027']);
  });

  it("sans aucune année dans le texte, retient l'occurrence la plus proche de la synchronisation", () => {
    expect(parseDates('16/01 et 17/01', new Date('2026-12-14T04:00:00.000Z'))).toEqual(['16/01/2027', '17/01/2027']);
    // Un mois après le stage, il reste dans le passé au lieu de sauter d'un an
    expect(parseDates('16/01 et 17/01', new Date('2027-02-20T04:00:00.000Z'))).toEqual(['16/01/2027', '17/01/2027']);
  });

  it('ignore les nombres qui ne sont pas des jours et les dates impossibles', () => {
    expect(parseDates('2 week-ends en mars')).toEqual([]);
    expect(parseDates('Le 31/02/2027')).toEqual([]);
    expect(parseDates('A définir')).toEqual([]);
    expect(parseDates('')).toEqual([]);
  });

  it('accepte « 1er » et les mois sans accent', () => {
    expect(parseDates('1er et 2 fevrier 2027')).toEqual(['01/02/2027', '02/02/2027']);
    expect(parseDates('15 aout 2027')).toEqual(['15/08/2027']);
  });
});

describe('parseTarif', () => {
  it('should extract numeric price', () => {
    expect(parseTarif('Prix: 100€')).toBe(100);
    expect(parseTarif('Tarif: 100 euros')).toBe(100);
    expect(parseTarif('100')).toBe(100);
  });

  it('garde les décimales (tarif réel « 2.5€ » lu 2 auparavant)', () => {
    expect(parseTarif('2.5€')).toBe(2.5);
    expect(parseTarif('2,50 €')).toBe(2.5);
    expect(parseTarif('150€')).toBe(150);
  });

  it('should handle invalid formats', () => {
    expect(parseTarif('Gratuit')).toBe(0);
    expect(parseTarif('')).toBe(0);
    expect(parseTarif('Prix sur demande')).toBe(0);
  });
});

describe('parseEmail & getDecryptedEmailFromCharCodeArray', () => {
  it('should decrypt email from char codes', () => {
    const charCodes = 'mailto:test@example.com'.split('').map(c => c.charCodeAt(0));
    expect(getDecryptedEmailFromCharCodeArray(charCodes)).toBe('test@example.com');
  });

  it('should handle invalid char codes', () => {
    expect(() => getDecryptedEmailFromCharCodeArray([])).toThrow();
  });
});

describe('parseDocuments', () => {
  it('should parse PDF documents', () => {
    const html = `
      <div>
        <a href="/export/pdf/inscription.pdf">PDF : Fiche inscription</a>
        <a href="/export/pdf/cursus.pdf">PDF : Cursus formation</a>
      </div>
    `;
    const $ = cheerio.load(html);
    const docs = parseDocuments($('div'));

    expect(docs).toHaveLength(2);
    expect(docs[0]).toEqual({
      type: 'inscription',
      nom: 'Fiche inscription',
      url: 'https://www.ffcam.fr/export/pdf/inscription.pdf'
    });
    expect(docs[1].type).toBe('cursus');
  });

  it('should handle empty or invalid documents', () => {
    const $ = cheerio.load('<div></div>');
    expect(parseDocuments($('div'))).toEqual([]);
  });
});

// Test helper pour cheerio
describe('extractText', () => {
  it('should extract text after label', () => {
    const html = '<div><label>Name:</label> John Doe</div>';
    const $ = cheerio.load(html);
    expect(extractText($('div'), 'Name')).toBe('John Doe');
  });
});