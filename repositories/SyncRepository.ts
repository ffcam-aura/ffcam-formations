import { prisma } from "@/lib/prisma";

/** Marge autour du dernier sync : ses lots s'étalent sur quelques secondes. */
const LAST_SYNC_WINDOW_MS = 60 * 60 * 1000;

/** Lectures propres au garde-fou du sync. */
export class SyncRepository {
    /**
     * Nombre de formations vues par le dernier sync (last_seen_at à moins d'une heure du
     * plus récent), ou 0 si aucun sync n'a encore eu lieu. À lire avant l'import, qui
     * réécrit last_seen_at.
     */
    async countFormationsSeenInLastSync(): Promise<number> {
        const { _max } = await prisma.formations.aggregate({ _max: { last_seen_at: true } });
        const lastSync = _max.last_seen_at;
        if (!lastSync) return 0;

        return prisma.formations.count({
            where: { last_seen_at: { gte: new Date(lastSync.getTime() - LAST_SYNC_WINDOW_MS) } }
        });
    }
}
