import { FFCAMScraper } from '@/lib/scraper';
import { EmailService } from '@/services/email/email.service';
import { Formation } from '@/types/formation';
import { env } from '@/env';
import { FormationRepository } from '@/repositories/FormationRepository';
import { SyncRepository } from '@/repositories/SyncRepository';
import { FormationService } from './formations.service';
import { isValidReference } from '@/lib/regions';
import { escapeHtml } from '@/lib/html';
import { logger } from '@/lib/logger';

const formationRepository = new FormationRepository();
const formationService = new FormationService(formationRepository);
const syncRepository = new SyncRepository();

interface SyncError {
    reference: string;
    error: string;
}

/** Élément de la page FFCAM écarté avant l'import : sa référence ne suit pas le format attendu. */
interface RejectedFormation {
    reference: string;
    titre: string;
}

interface SyncStats {
    total: number;
    synchronized: number;
    errors: number;
    rejected: number;
    duration: string;
}

interface SyncResult {
    /** Formations à référence valide, soumises à l'import */
    formations: Formation[];
    succeeded: number;
    errors: SyncError[];
    rejected: RejectedFormation[];
    duration: number;
    stats: SyncStats;
}

/**
 * En dessous de cette part du sync précédent, la page récupérée est jugée tronquée (maintenance,
 * structure modifiée) : rien n'est importé. Le volume publié par la FFCAM varie selon la saison,
 * mais jamais de moitié d'un jour à l'autre.
 */
const MIN_SHARE_OF_PREVIOUS_SYNC = 0.5;

const REJECTED_SAMPLE_SIZE = 5;

export class SyncService {
    private static readonly BATCH_SIZE = 50;

    /**
     * Récupère la page FFCAM puis importe les formations. Lève une erreur, avant toute écriture,
     * si la page ne contient aucune formation valide ou moitié moins qu'au sync précédent :
     * la route envoie alors l'email d'erreur et signale l'échec au healthcheck.
     */
    static async synchronize(): Promise<SyncResult> {
        const startTime = new Date();
        logger.info('Démarrage de la récupération des formations FFCAM');

        const scraped = await FFCAMScraper.scrapeFormations();
        const { formations, rejected } = this.splitByReference(scraped);

        if (rejected.length > 0) {
            logger.warn('Formations écartées : référence illisible', {
                count: rejected.length,
                references: rejected.slice(0, REJECTED_SAMPLE_SIZE).map(r => r.reference)
            });
        }

        // Lu avant l'import, qui réécrit last_seen_at
        const previousCount = await syncRepository.countFormationsSeenInLastSync();
        this.assertPlausibleVolume(formations.length, previousCount, rejected);

        const { succeeded, errors } = await this.syncFormations(formations);

        const duration = (new Date().getTime() - startTime.getTime()) / 1000;

        return {
            formations,
            succeeded,
            errors,
            rejected,
            duration,
            stats: {
                total: formations.length,
                synchronized: succeeded,
                errors: errors.length,
                rejected: rejected.length,
                duration: `${duration.toFixed(2)}s`,
            }
        };
    }

    private static splitByReference(scraped: Formation[]): { formations: Formation[]; rejected: RejectedFormation[] } {
        const formations: Formation[] = [];
        const rejected: RejectedFormation[] = [];
        for (const formation of scraped) {
            if (isValidReference(formation.reference)) {
                formations.push(formation);
            } else {
                rejected.push({ reference: formation.reference, titre: formation.titre });
            }
        }
        return { formations, rejected };
    }

    private static assertPlausibleVolume(validCount: number, previousCount: number, rejected: RejectedFormation[]): void {
        const rejectedInfo = rejected.length > 0
            ? ` ${rejected.length} élément(s) écarté(s) pour référence illisible (ex. : ${rejected
                .slice(0, REJECTED_SAMPLE_SIZE)
                .map(r => r.reference || '(vide)')
                .join(', ')}).`
            : '';

        if (validCount === 0) {
            throw new Error(
                `Sync interrompu : aucune formation valide sur la page FFCAM (page vide, en maintenance ou structure modifiée).${rejectedInfo} Aucune donnée n'a été modifiée.`
            );
        }

        if (previousCount > 0 && validCount < previousCount * MIN_SHARE_OF_PREVIOUS_SYNC) {
            throw new Error(
                `Sync interrompu : ${validCount} formation(s) valide(s) contre ${previousCount} au sync précédent (moins de la moitié), page FFCAM probablement tronquée.${rejectedInfo} Aucune donnée n'a été modifiée.`
            );
        }
    }

    private static async syncFormations(formations: Formation[]) {
        logger.info('Début de la synchronisation avec la base de données', { total: formations.length });
        let succeeded = 0;
        const errors: SyncError[] = [];

        // Traiter les formations par lots
        for (let i = 0; i < formations.length; i += this.BATCH_SIZE) {
            const batch = formations.slice(i, i + this.BATCH_SIZE);
            try {
                await formationService.upsertFormations(batch);
                succeeded += batch.length;
                process.stdout.write(`\r• Progression : ${succeeded}/${formations.length} formations synchronisées`);
            } catch (error) {
                logger.error('Erreur synchronisation lot', error as Error, {
                    batchNumber: Math.floor(i / this.BATCH_SIZE) + 1,
                    batchSize: batch.length
                });
                // Fallback : traitement individuel en cas d'échec du lot
                for (const formation of batch) {
                    try {
                        await formationService.upsertFormation(formation);
                        succeeded++;
                        process.stdout.write(`\r• Progression : ${succeeded}/${formations.length} formations synchronisées`);
                    } catch (formationError) {
                        logger.error('Erreur synchronisation formation', formationError as Error, {
                            reference: formation.reference
                        });
                        errors.push({
                            reference: formation.reference,
                            error: formationError instanceof Error ? formationError.message : String(formationError)
                        });
                    }
                }
            }
        }

        return { succeeded, errors };
    }

    static async sendErrorReport(error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);

        await EmailService.sendEmail({
            to: env.SYNC_NOTIFICATION_EMAIL,
            subject: '[FFCAM] ❌ Erreur critique lors de la synchronisation',
            html: this.generateErrorReport(errorMessage),
        });
    }

    static async sendPartialErrorReport(syncResult: SyncResult): Promise<void> {
        const { errors, rejected } = syncResult;
        if (errors.length === 0 && rejected.length === 0) return;

        const problems = [
            errors.length > 0 ? `${errors.length} erreur(s)` : null,
            rejected.length > 0 ? `${rejected.length} formation(s) écartée(s)` : null,
        ].filter(Boolean).join(' et ');

        await EmailService.sendEmail({
            to: env.SYNC_NOTIFICATION_EMAIL,
            subject: `[FFCAM] ⚠️ Sync terminé avec ${problems}`,
            html: this.generatePartialErrorReport(syncResult),
        });
    }

    /**
     * Ping healthcheck service (dead man's switch pattern)
     * Signals success or failure to an external monitoring service like healthchecks.io
     */
    static async pingHealthcheck(success: boolean, message?: string): Promise<void> {
        const baseUrl = env.HEALTHCHECK_SYNC_URL;
        if (!baseUrl) {
            logger.info('Healthcheck URL not configured, skipping ping');
            return;
        }

        const url = success ? baseUrl : `${baseUrl}/fail`;

        try {
            const response = await fetch(url, {
                method: 'POST',
                body: message,
                signal: AbortSignal.timeout(10000), // 10s timeout
            });

            if (!response.ok) {
                logger.warn('Healthcheck ping failed', { status: response.status, url });
            } else {
                logger.info('Healthcheck ping successful', { success, url });
            }
        } catch (error) {
            // Don't throw - healthcheck failure shouldn't break the sync
            logger.warn('Failed to ping healthcheck', { error: error instanceof Error ? error.message : String(error) });
        }
    }

    private static generateErrorReport(errorMessage: string): string {
        return `
            <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto;">
                <h1 style="color: #dc2626;">❌ Erreur critique de synchronisation FFCAM</h1>

                <div style="background-color: #fff1f2; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h2 style="color: #991b1b; margin-top: 0;">⚠️ Détails de l'erreur</h2>
                    <pre style="background-color: #fee2e2; padding: 15px; border-radius: 4px; overflow-x: auto; white-space: pre-wrap;">${escapeHtml(errorMessage)}</pre>
                </div>
            </div>
        `;
    }

    private static generatePartialErrorReport(syncResult: SyncResult): string {
        const errorsList = syncResult.errors
            .map(e => `<li><strong>${escapeHtml(e.reference)}</strong>: ${escapeHtml(e.error)}</li>`)
            .join('\n');

        const rejectedList = syncResult.rejected
            .map(r => `<li><strong>${escapeHtml(r.reference || '(référence vide)')}</strong>: ${escapeHtml(r.titre || '(sans titre)')}</li>`)
            .join('\n');

        return `
            <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto;">
                <h1 style="color: #d97706;">⚠️ Synchronisation FFCAM terminée avec erreurs</h1>

                <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h2 style="color: #1e293b; margin-top: 0;">📊 Résumé</h2>
                    <ul style="list-style: none; padding: 0;">
                        <li>✅ Formations synchronisées : ${syncResult.succeeded}/${syncResult.formations.length}</li>
                        <li>❌ Erreurs : ${syncResult.errors.length}</li>
                        <li>🚫 Écartées (référence illisible) : ${syncResult.rejected.length}</li>
                        <li>⏱️ Durée : ${syncResult.duration.toFixed(1)}s</li>
                    </ul>
                </div>

                ${errorsList ? `
                <div style="background-color: #fffbeb; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h2 style="color: #92400e; margin-top: 0;">❌ Formations en erreur</h2>
                    <ul style="color: #78350f;">
                        ${errorsList}
                    </ul>
                </div>` : ''}

                ${rejectedList ? `
                <div style="background-color: #fffbeb; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h2 style="color: #92400e; margin-top: 0;">🚫 Formations écartées : référence illisible</h2>
                    <p style="color: #78350f;">Elles n'ont pas été importées. Si elles sont nombreuses, le format des références de la page FFCAM a sans doute changé.</p>
                    <ul style="color: #78350f;">
                        ${rejectedList}
                    </ul>
                </div>` : ''}
            </div>
        `;
    }
}
