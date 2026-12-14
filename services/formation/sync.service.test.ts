import { describe, it, expect, vi, beforeEach } from 'vitest';

const { upsertFormations, upsertFormation, countFormationsSeenInLastSync } = vi.hoisted(() => ({
  upsertFormations: vi.fn(),
  upsertFormation: vi.fn(),
  countFormationsSeenInLastSync: vi.fn(),
}));

// Mock dependencies before imports
vi.mock('@/lib/scraper', () => ({
  FFCAMScraper: {
    scrapeFormations: vi.fn(),
  },
}));

vi.mock('@/services/email/email.service', () => ({
  EmailService: {
    sendEmail: vi.fn(),
  },
}));

vi.mock('@/env', () => ({
  env: {
    SYNC_NOTIFICATION_EMAIL: 'admin@test.com',
    HEALTHCHECK_SYNC_URL: 'https://hc-ping.com/test-uuid',
  },
}));

vi.mock('@/repositories/FormationRepository', () => ({
  FormationRepository: class {},
}));

vi.mock('@/repositories/SyncRepository', () => ({
  SyncRepository: class {
    countFormationsSeenInLastSync = countFormationsSeenInLastSync;
  },
}));

vi.mock('@/services/formation/formations.service', () => ({
  FormationService: class {
    upsertFormations = upsertFormations;
    upsertFormation = upsertFormation;
  },
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

// Mock global fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

import { SyncService } from './sync.service';
import { FFCAMScraper } from '@/lib/scraper';
import { EmailService } from '@/services/email/email.service';
import { Formation } from '@/types/formation';

/** Référence au format FFCAM (comité 84), numérotée pour rester unique. */
const ref = (n: number) => `2027ALPIINI84${String(n).padStart(3, '0')}`;

const createMockFormation = (reference: string): Formation => ({
  reference,
  titre: `Formation ${reference}`,
  dates: ['01/01/2024'],
  lieu: 'Lyon',
  informationStagiaire: '',
  nombreParticipants: 10,
  placesRestantes: 5,
  hebergement: 'Gîte',
  tarif: 100,
  discipline: 'Alpinisme',
  organisateur: 'FFCAM',
  responsable: 'John Doe',
  emailContact: 'contact@test.com',
  documents: [],
  firstSeenAt: new Date().toISOString(),
  lastSeenAt: new Date().toISOString(),
});

const createMockFormations = (count: number) =>
  Array.from({ length: count }, (_, i) => createMockFormation(ref(i + 1)));

const emptyResult = () => ({
  formations: [],
  succeeded: 0,
  errors: [],
  rejected: [],
  duration: 1,
  stats: { total: 0, synchronized: 0, errors: 0, rejected: 0, duration: '1s' },
});

describe('SyncService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    upsertFormations.mockReset().mockResolvedValue(undefined);
    upsertFormation.mockReset().mockResolvedValue(undefined);
    countFormationsSeenInLastSync.mockReset().mockResolvedValue(0);
  });

  describe('synchronize', () => {
    it('should scrape formations and return sync result', async () => {
      const mockFormations = [createMockFormation(ref(1)), createMockFormation(ref(2))];

      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue(mockFormations);

      const result = await SyncService.synchronize();

      expect(FFCAMScraper.scrapeFormations).toHaveBeenCalled();
      expect(upsertFormations).toHaveBeenCalledWith(mockFormations);
      expect(result.formations).toEqual(mockFormations);
      expect(result.succeeded).toBe(2);
      expect(result.errors).toEqual([]);
      expect(result.rejected).toEqual([]);
      expect(result.stats.total).toBe(2);
    });

    it("lève une erreur sans rien importer quand la page ne contient aucune formation", async () => {
      // Page de maintenance servie en HTTP 200 ou structure modifiée : le sélecteur ne trouve rien
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue([]);

      await expect(SyncService.synchronize()).rejects.toThrow(/aucune formation valide/);
      expect(upsertFormations).not.toHaveBeenCalled();
      expect(upsertFormation).not.toHaveBeenCalled();
    });

    it('should propagate scraper errors', async () => {
      const error = new Error('Scraping failed');
      vi.mocked(FFCAMScraper.scrapeFormations).mockRejectedValue(error);

      await expect(SyncService.synchronize()).rejects.toThrow('Scraping failed');
    });

    it('should track duration', async () => {
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue([createMockFormation(ref(1))]);

      const result = await SyncService.synchronize();

      expect(result.duration).toBeGreaterThanOrEqual(0);
      expect(result.stats.duration).toMatch(/^\d+\.\d{2}s$/);
    });
  });

  describe('synchronize : garde-fou', () => {
    it("écarte et liste les formations dont la référence est illisible, importe les autres", async () => {
      const valides = createMockFormations(3);
      const sansReference = { ...createMockFormation(''), titre: 'Stage sans référence' };
      const autreFormat = createMockFormation('REF-001');
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue([valides[0], sansReference, valides[1], autreFormat, valides[2]]);

      const result = await SyncService.synchronize();

      expect(upsertFormations).toHaveBeenCalledWith(valides);
      expect(result.formations).toEqual(valides);
      expect(result.succeeded).toBe(3);
      expect(result.rejected).toEqual([
        { reference: '', titre: 'Stage sans référence' },
        { reference: 'REF-001', titre: 'Formation REF-001' },
      ]);
      expect(result.stats.rejected).toBe(2);
    });

    it("lève une erreur quand aucune référence n'est lisible (format changé côté FFCAM)", async () => {
      // Sans garde, les formations se fondraient toutes dans une seule ligne de référence ''
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue([createMockFormation(''), createMockFormation('')]);

      await expect(SyncService.synchronize()).rejects.toThrow(/aucune formation valide.*2 élément\(s\) écarté\(s\)/);
      expect(upsertFormations).not.toHaveBeenCalled();
    });

    it('lève une erreur sans rien importer sous la moitié du sync précédent', async () => {
      countFormationsSeenInLastSync.mockResolvedValue(267);
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue(createMockFormations(133));

      await expect(SyncService.synchronize()).rejects.toThrow(/133 formation\(s\) valide\(s\) contre 267/);
      expect(upsertFormations).not.toHaveBeenCalled();
    });

    it('importe normalement à partir de la moitié du sync précédent', async () => {
      countFormationsSeenInLastSync.mockResolvedValue(266);
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue(createMockFormations(133));

      const result = await SyncService.synchronize();

      expect(result.succeeded).toBe(133);
    });

    it('lit le volume du sync précédent avant tout import', async () => {
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue(createMockFormations(2));

      await SyncService.synchronize();

      expect(countFormationsSeenInLastSync.mock.invocationCallOrder[0])
        .toBeLessThan(upsertFormations.mock.invocationCallOrder[0]);
    });

    it('sans sync précédent, seule la page vide est refusée', async () => {
      countFormationsSeenInLastSync.mockResolvedValue(0);
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue(createMockFormations(1));

      const result = await SyncService.synchronize();

      expect(result.succeeded).toBe(1);
    });
  });

  describe('synchronize : repli formation par formation', () => {
    it("après l'échec d'un lot, réessaie chaque formation et ne compte en erreur que celles qui échouent", async () => {
      const formations = createMockFormations(4);
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue(formations);
      upsertFormations.mockRejectedValue(new Error('transaction annulée'));
      upsertFormation.mockImplementation(async (formation: Formation) => {
        if (formation.reference === ref(3)) throw new Error('valeur trop longue');
      });

      const result = await SyncService.synchronize();

      expect(upsertFormation).toHaveBeenCalledTimes(4);
      expect(result.succeeded).toBe(3);
      expect(result.errors).toEqual([{ reference: ref(3), error: 'valeur trop longue' }]);
    });

    it("n'applique le repli qu'au lot en échec", async () => {
      const formations = createMockFormations(60); // lots de 50 et 10
      vi.mocked(FFCAMScraper.scrapeFormations).mockResolvedValue(formations);
      upsertFormations.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('transaction annulée'));

      const result = await SyncService.synchronize();

      expect(upsertFormations).toHaveBeenCalledTimes(2);
      expect(upsertFormation).toHaveBeenCalledTimes(10);
      expect(result.succeeded).toBe(60);
      expect(result.errors).toEqual([]);
    });
  });

  describe('sendErrorReport', () => {
    it('should send error email with correct subject', async () => {
      vi.mocked(EmailService.sendEmail).mockResolvedValue(undefined);

      await SyncService.sendErrorReport(new Error('Test error'));

      expect(EmailService.sendEmail).toHaveBeenCalledWith({
        to: 'admin@test.com',
        subject: '[FFCAM] ❌ Erreur critique lors de la synchronisation',
        html: expect.stringContaining('Test error'),
      });
    });

    it('should handle non-Error objects', async () => {
      vi.mocked(EmailService.sendEmail).mockResolvedValue(undefined);

      await SyncService.sendErrorReport('String error');

      expect(EmailService.sendEmail).toHaveBeenCalledWith({
        to: 'admin@test.com',
        subject: expect.any(String),
        html: expect.stringContaining('String error'),
      });
    });

    it("échappe le HTML du message d'erreur", async () => {
      vi.mocked(EmailService.sendEmail).mockResolvedValue(undefined);

      await SyncService.sendErrorReport(new Error('Référence <b>x</b> & "y"'));

      const { html } = vi.mocked(EmailService.sendEmail).mock.calls[0][0];
      expect(html).toContain('Référence &lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot;');
      expect(html).not.toContain('<b>x</b>');
    });
  });

  describe('sendPartialErrorReport', () => {
    it('should not send email when no errors', async () => {
      await SyncService.sendPartialErrorReport(emptyResult());

      expect(EmailService.sendEmail).not.toHaveBeenCalled();
    });

    it('should send email with error details when errors exist', async () => {
      vi.mocked(EmailService.sendEmail).mockResolvedValue(undefined);

      const syncResult = {
        ...emptyResult(),
        formations: [createMockFormation('F1'), createMockFormation('F2')],
        succeeded: 1,
        errors: [{ reference: 'F2', error: 'Parse error' }],
        duration: 2.5,
        stats: { total: 2, synchronized: 1, errors: 1, rejected: 0, duration: '2.50s' },
      };

      await SyncService.sendPartialErrorReport(syncResult);

      expect(EmailService.sendEmail).toHaveBeenCalledWith({
        to: 'admin@test.com',
        subject: '[FFCAM] ⚠️ Sync terminé avec 1 erreur(s)',
        html: expect.stringContaining('F2'),
      });
    });

    it('should include all error references in email', async () => {
      vi.mocked(EmailService.sendEmail).mockResolvedValue(undefined);

      const syncResult = {
        ...emptyResult(),
        errors: [
          { reference: 'F1', error: 'Error 1' },
          { reference: 'F2', error: 'Error 2' },
        ],
        stats: { total: 2, synchronized: 0, errors: 2, rejected: 0, duration: '1s' },
      };

      await SyncService.sendPartialErrorReport(syncResult);

      const emailCall = vi.mocked(EmailService.sendEmail).mock.calls[0][0];
      expect(emailCall.html).toContain('F1');
      expect(emailCall.html).toContain('F2');
      expect(emailCall.html).toContain('Error 1');
      expect(emailCall.html).toContain('Error 2');
    });

    it('liste les formations écartées, même sans erreur d\'import', async () => {
      vi.mocked(EmailService.sendEmail).mockResolvedValue(undefined);

      await SyncService.sendPartialErrorReport({
        ...emptyResult(),
        rejected: [{ reference: '', titre: 'Stage sans référence' }, { reference: 'REF-001', titre: 'Autre' }],
      });

      const { subject, html } = vi.mocked(EmailService.sendEmail).mock.calls[0][0];
      expect(subject).toBe('[FFCAM] ⚠️ Sync terminé avec 2 formation(s) écartée(s)');
      expect(html).toContain('(référence vide)');
      expect(html).toContain('Stage sans référence');
      expect(html).toContain('REF-001');
    });

    it('échappe le HTML des références, titres et messages', async () => {
      vi.mocked(EmailService.sendEmail).mockResolvedValue(undefined);

      await SyncService.sendPartialErrorReport({
        ...emptyResult(),
        errors: [{ reference: '<i>F1</i>', error: 'colonne "titre" <script>' }],
        rejected: [{ reference: 'X', titre: '<a href="https://exemple.test">Inscription</a>' }],
      });

      const { html } = vi.mocked(EmailService.sendEmail).mock.calls[0][0];
      expect(html).toContain('&lt;i&gt;F1&lt;/i&gt;');
      expect(html).toContain('colonne &quot;titre&quot; &lt;script&gt;');
      expect(html).toContain('&lt;a href=&quot;https://exemple.test&quot;&gt;');
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<a href');
    });
  });

  describe('pingHealthcheck', () => {
    it('should POST to healthcheck URL on success', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await SyncService.pingHealthcheck(true, 'Test message');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://hc-ping.com/test-uuid',
        expect.objectContaining({
          method: 'POST',
          body: 'Test message',
        })
      );
    });

    it('should POST to /fail endpoint on failure', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await SyncService.pingHealthcheck(false, 'Error message');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://hc-ping.com/test-uuid/fail',
        expect.objectContaining({
          method: 'POST',
          body: 'Error message',
        })
      );
    });

    it('should not throw on fetch error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      // Should not throw
      await expect(SyncService.pingHealthcheck(true)).resolves.toBeUndefined();
    });

    it('should log warning on non-ok response', async () => {
      mockFetch.mockResolvedValue({ ok: false, status: 500 });
      const { logger } = await import('@/lib/logger');

      await SyncService.pingHealthcheck(true);

      expect(logger.warn).toHaveBeenCalledWith(
        'Healthcheck ping failed',
        expect.objectContaining({ status: 500 })
      );
    });
  });

  describe('pingHealthcheck without URL configured', () => {
    beforeEach(() => {
      vi.doMock('@/env', () => ({
        env: {
          SYNC_NOTIFICATION_EMAIL: 'admin@test.com',
          HEALTHCHECK_SYNC_URL: undefined,
        },
      }));
    });

    it('should skip ping when URL is not configured', async () => {
      // Re-import to get new mock
      vi.resetModules();
      const { SyncService: SyncServiceNoUrl } = await import('./sync.service');

      await SyncServiceNoUrl.pingHealthcheck(true);

      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
