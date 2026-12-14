import { MetadataRoute } from 'next';
import { getCachedFormations, getCachedDisciplines } from '@/lib/cachedFormations';
import { generateFormationSlug } from '@/utils/slug';
import { logger } from '@/lib/logger';
import { isUpcomingFormation, latestSeenAt, utcToday } from '@/lib/formationVisibility';

// force-dynamic : évite la dépendance DB au build. Les lectures passent par le
// cache, donc DB touchée ~1×/jour (pas à chaque crawl).
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://formations.ffcam-aura.fr';

  // Pages statiques avec leurs priorités
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/a-propos`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/politique-confidentialite`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    // /notifications est réservée aux comptes connectés : pas de place dans le sitemap
  ];

  try {
    // Récupérer toutes les disciplines disponibles (cache partagé)
    const disciplines = await getCachedDisciplines();

    const disciplinePages: MetadataRoute.Sitemap = disciplines.map(discipline => ({
      url: `${baseUrl}?discipline=${encodeURIComponent(discipline)}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    }));

    // Liste déjà privée des formations retirées du site FFCAM (FormationRepository)
    const formations = await getCachedFormations();

    // Formations à venir, même règle que la liste de l'accueil
    const lastSync = latestSeenAt(formations);
    const today = utcToday();
    const activeFormations = formations.filter(formation => isUpcomingFormation(formation, lastSync, today));

    const formationPages: MetadataRoute.Sitemap = activeFormations.map(formation => ({
      url: `${baseUrl}/formation/${generateFormationSlug(formation)}`,
      lastModified: new Date(formation.lastSeenAt),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }));

    return [
      ...staticPages,
      ...disciplinePages,
      ...formationPages.slice(0, 1000), // Limiter à 1000 formations pour éviter un sitemap trop gros
    ];
  } catch (error) {
    logger.error('Erreur lors de la génération du sitemap', error as Error);
    // Retourner au minimum les pages statiques en cas d'erreur
    return staticPages;
  }
}