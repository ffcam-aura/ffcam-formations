import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import RootLayout from '@/app/layout';

vi.mock('next/font/google', () => ({ Source_Sans_3: () => ({ variable: 'font-source-sans' }) }));
vi.mock('@clerk/nextjs', () => ({ ClerkProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@clerk/localizations', () => ({ frFR: {} }));
vi.mock('@vercel/analytics/react', () => ({ Analytics: () => null }));
vi.mock('@/components/features/layout/Navbar', () => ({
  default: () => <a href="#main-content">Aller au contenu principal</a>,
}));
vi.mock('@/components/features/layout/Footer', () => ({ default: () => <footer /> }));
vi.mock('@/components/ui/toaster', () => ({ Toaster: () => null }));
vi.mock('@/components/ui/navigation-loader', () => ({ default: () => null }));
vi.mock('@/components/seo/StructuredData', () => ({
  OrganizationStructuredData: () => null,
  WebSiteStructuredData: () => null,
}));

describe('RootLayout', () => {
  it("donne au lien d'évitement une cible focalisable autour du contenu de chaque page", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <main>Contenu de la fiche</main>
      </RootLayout>
    );
    const doc = new DOMParser().parseFromString(html, 'text/html');

    const cible = doc.getElementById('main-content');
    expect(cible).not.toBeNull();
    expect(cible?.getAttribute('tabindex')).toBe('-1');
    expect(cible?.querySelector('main')?.textContent).toBe('Contenu de la fiche');
    expect(doc.querySelectorAll('#main-content')).toHaveLength(1);
  });
});
