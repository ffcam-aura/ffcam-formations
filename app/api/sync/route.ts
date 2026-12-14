export const maxDuration = 60;
import { revalidateTag } from 'next/cache';
import { SyncService } from '@/services/formation/sync.service';
import { FORMATIONS_CACHE_TAG } from '@/lib/cachedFormations';
import { logger } from '@/lib/logger';
import { validateCronSecret, unauthorizedResponse } from '@/lib/auth';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (!validateCronSecret(authHeader)) {
    return unauthorizedResponse();
  }

  try {
    const syncResult = await SyncService.synchronize();

    // Reflète le sync sans attendre le TTL du cache.
    revalidateTag(FORMATIONS_CACHE_TAG);

    // Build report for healthcheck (visible in healthchecks.io dashboard)
    const { errors, rejected } = syncResult;
    const hasProblems = errors.length > 0 || rejected.length > 0;
    const status = hasProblems ? '⚠️' : '✅';
    const errorInfo = errors.length > 0
      ? `⚠️ ${errors.length} erreur(s): ${errors.map(e => e.reference).join(', ')}`
      : '';
    const rejectedInfo = rejected.length > 0
      ? `🚫 ${rejected.length} formation(s) écartée(s), référence illisible: ${rejected.map(r => r.reference || '(vide)').join(', ')}`
      : '';
    const message = [
      `${status} Sync FFCAM - ${syncResult.succeeded}/${syncResult.formations.length} formations`,
      `⏱️ Durée: ${syncResult.duration.toFixed(1)}s`,
      errorInfo,
      rejectedInfo,
    ].filter(Boolean).join('\n');

    // Formations en erreur ou écartées : email de compte rendu au mainteneur
    if (hasProblems) {
      await SyncService.sendPartialErrorReport(syncResult);
    }

    await SyncService.pingHealthcheck(true, message);

    return Response.json({ success: true, stats: syncResult.stats });
  } catch (error) {
    logger.error('Erreur API /api/sync', error);

    const message = error instanceof Error ? error.message : String(error);

    // Send error email AND ping healthcheck as failed
    await Promise.all([
      SyncService.sendErrorReport(error),
      SyncService.pingHealthcheck(false, message),
    ]);

    // 500 : l'échec se voit aussi dans les logs Vercel et pour un appel manuel
    return Response.json({ success: false, error: message }, { status: 500 });
  }
}
export const dynamic = 'force-dynamic'