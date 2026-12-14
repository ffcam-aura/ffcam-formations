import { describe, it, expect, vi, beforeEach } from 'vitest';
import { makeFormation } from '@/test/factories';

// Câblage réel de l'envoi des alertes : route → NotificationService → NotificationProcessor →
// UserService → UserRepository / NotificationRepository. Seuls Prisma, l'envoi SMTP et la
// lecture des formations sont simulés. Un câblage cassé ferait ignorer chaque discipline
// (erreur attrapée) et le run répondrait « 0 abonné notifié » sans échouer.

const SECRET = 'test-secret-12345678901234567890';

const { prisma, getRecentFormations, sendEmail } = vi.hoisted(() => ({
  prisma: {
    user_preferences: { findMany: vi.fn() },
    user_notification_preferences: { findFirst: vi.fn(), updateMany: vi.fn() },
  },
  getRecentFormations: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock('@/env', () => ({ env: { CRON_SECRET: 'test-secret-12345678901234567890' } }));
vi.mock('@/lib/prisma', () => ({ prisma }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/repositories/FormationRepository', () => ({ FormationRepository: class {} }));
vi.mock('@/services/formation/formations.service', () => ({
  FormationService: class { getRecentFormations = getRecentFormations; },
}));
vi.mock('@/services/email/email.service', () => ({ EmailService: { sendEmail } }));

import { GET } from '../notifications/send/route';

const appel = () =>
  GET(new Request('http://localhost/api/notifications/send', { headers: { Authorization: `Bearer ${SECRET}` } }));

describe('GET /api/notifications/send (câblage réel)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getRecentFormations.mockResolvedValue([
      makeFormation({
        reference: '2027ALPIINI84001',
        titre: 'Initiateur alpinisme',
        discipline: 'Alpinisme',
        firstSeenAt: new Date().toISOString(),
      }),
    ]);
    prisma.user_preferences.findMany.mockResolvedValue([
      { user_id: 'user_1', email: 'abonne@example.org', regions: [], niveaux: [] },
    ]);
    prisma.user_notification_preferences.findFirst.mockResolvedValue({
      last_notified_at: null,
      created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    });
    prisma.user_notification_preferences.updateMany.mockResolvedValue({ count: 1 });
    sendEmail.mockResolvedValue(undefined);
  });

  it("envoie l'alerte à l'abonné de la discipline et date son dernier email", async () => {
    const response = await appel();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.stats).toMatchObject({ usersNotified: 1, formationsSent: 1, usersInError: 0 });
    expect(prisma.user_preferences.findMany).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'abonne@example.org',
      subject: '[FFCAM] 1 nouvelle formation',
    }));
    expect(prisma.user_notification_preferences.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ user_preferences: { user_id: 'user_1' } }),
      data: { last_notified_at: expect.any(Date) },
    }));
  });
});
