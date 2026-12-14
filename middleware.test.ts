// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Remplace le test e2e « notifications redirects to sign-in » : seul le routage est vérifié ici,
// la redirection elle-même est le comportement de auth.protect() de Clerk.
vi.mock('@clerk/nextjs/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@clerk/nextjs/server')>();
  return { ...actual, clerkMiddleware: (handler: unknown) => handler };
});

import middleware from './middleware';

type Handler = (auth: { protect: () => Promise<void> }, req: NextRequest) => Promise<void>;

const protectCalledFor = async (path: string) => {
  const protect = vi.fn().mockResolvedValue(undefined);
  await (middleware as unknown as Handler)({ protect }, new NextRequest(`https://formations.ffcam-aura.fr${path}`));
  return protect.mock.calls.length > 0;
};

describe('middleware Clerk', () => {
  it.each([['/notifications'], ['/notifications/'], ['/notifications?discipline=Alpinisme']])(
    'exige une connexion sur %s',
    async path => {
      expect(await protectCalledFor(path)).toBe(true);
    }
  );

  it.each([['/'], ['/a-propos'], ['/politique-confidentialite'], ['/formation/initiateur-2027ALPIINI84001'], ['/api/formations'], ['/sign-in']])(
    'laisse %s public',
    async path => {
      expect(await protectCalledFor(path)).toBe(false);
    }
  );
});
