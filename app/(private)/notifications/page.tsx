import type { Metadata } from 'next';
import NotificationsForm from '@/components/features/notifications/NotificationsForm';
import { getCachedDisciplines } from '@/lib/cachedFormations';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Notifications',
  description: 'Gérez vos préférences de notification pour les formations FFCAM',
  robots: { index: false, follow: false },
};

export default async function NotificationsPage() {
  let disciplines: string[] = [];

  try {
    // Liste en cache (invalidée par le sync) : une visite ne réveille pas la base
    disciplines = await getCachedDisciplines();
  } catch (error) {
    logger.error('Erreur lors de la récupération des disciplines', error as Error);
    disciplines = [];
  }

  const formattedDisciplines = disciplines.map(discipline => ({
    id: discipline,
    label: discipline
  }));

  return (
    <NotificationsForm initialDisciplines={formattedDisciplines} />
  );
}
