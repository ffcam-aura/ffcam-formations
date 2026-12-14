import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { metadata as publicLayout } from '@/app/(public)/layout';
import { metadata as aPropos } from '@/app/(public)/a-propos/page';
import PolitiquePage, { metadata as politique } from '@/app/(public)/politique-confidentialite/page';
import { metadata as signIn } from '@/app/(public)/sign-in/[[...sign-in]]/page';
import { metadata as signUp } from '@/app/(public)/sign-up/[[...sign-up]]/page';
import { metadata as notFound } from '@/app/not-found';
import { metadata as notifications } from '@/app/(private)/notifications/page';

vi.mock('@clerk/nextjs', () => ({ SignIn: () => null, SignUp: () => null }));
// La page /notifications lit les disciplines en base : aucune lecture ici, seules ses metadata comptent
vi.mock('@/lib/cachedFormations', () => ({ getCachedDisciplines: vi.fn() }));
vi.mock('@/repositories/FormationRepository', () => ({ FormationRepository: vi.fn() }));
vi.mock('@/services/formation/formations.service', () => ({ FormationService: vi.fn() }));
vi.mock('@/components/features/notifications/NotificationsForm', () => ({ default: () => null }));

describe('metadata des pages publiques', () => {
  it("l'accueil garde son titre sans « | Formations FFCAM » en double, les pages du groupe ont le leur", () => {
    expect(publicLayout.title).toEqual({
      absolute: 'Formations FFCAM - Alpinisme, Escalade, Ski',
      template: '%s | Formations FFCAM',
    });
  });

  it('À propos et la politique de confidentialité ont titre, description et URL canonique propres', () => {
    expect(aPropos).toMatchObject({ title: 'À propos', alternates: { canonical: '/a-propos' } });
    expect(politique).toMatchObject({
      title: 'Politique de confidentialité',
      alternates: { canonical: '/politique-confidentialite' },
    });
    expect(aPropos.description).toBeTruthy();
    expect(politique.description).toBeTruthy();
    expect(aPropos.description).not.toBe(publicLayout.description);
    expect(politique.description).not.toBe(publicLayout.description);
  });

  it('les pages de compte ne sont pas indexées', () => {
    expect(signIn.robots).toMatchObject({ index: false });
    expect(signUp.robots).toMatchObject({ index: false });
    expect(notifications).toMatchObject({ title: 'Notifications', robots: { index: false } });
  });

  it("la description de la 404 n'affiche pas d'entité HTML", () => {
    expect(notFound.description).toBe("La page que vous recherchez n'existe pas ou a été déplacée.");
  });
});

describe('politique de confidentialité', () => {
  afterEach(() => vi.useRealTimers());

  it('affiche la date de dernière modification du texte, pas celle du jour', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T12:00:00.000Z'));

    render(<PolitiquePage />);

    expect(screen.getByText('Dernière mise à jour : 6 juillet 2025')).toBeInTheDocument();
  });
});
