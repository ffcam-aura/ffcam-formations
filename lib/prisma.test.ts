import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { withConnectTimeout } from './prisma';

const constructed = vi.hoisted(() => [] as unknown[]);

vi.mock('@prisma/client', () => ({
  PrismaClient: class {
    constructor(options?: unknown) {
      constructed.push(options);
    }
  },
}));

const NEON_URL = 'postgres://app:secret@ep-exemple-pooler.eu-central-1.aws.neon.tech/verceldb?sslmode=require';

describe('withConnectTimeout', () => {
  it("ajoute connect_timeout=15 en gardant les autres paramètres", () => {
    expect(withConnectTimeout(NEON_URL)).toBe(`${NEON_URL}&connect_timeout=15`);
  });

  it("ajoute le paramètre à une URL qui n'en a aucun", () => {
    expect(withConnectTimeout('postgresql://u:p@localhost:5432/ffcam')).toBe(
      'postgresql://u:p@localhost:5432/ffcam?connect_timeout=15'
    );
  });

  it('respecte un connect_timeout déjà fixé', () => {
    const url = `${NEON_URL}&connect_timeout=30`;
    expect(withConnectTimeout(url)).toBe(url);
  });

  it.each([[undefined], [''], ['pas une url']])("renvoie undefined sans URL exploitable (%s)", raw => {
    expect(withConnectTimeout(raw)).toBeUndefined();
  });
});

describe('client Prisma partagé', () => {
  const globalForPrisma = global as unknown as { prisma?: unknown };

  beforeEach(() => {
    vi.resetModules();
    delete globalForPrisma.prisma;
    constructed.length = 0;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    delete globalForPrisma.prisma;
  });

  it("se connecte avec l'URL complétée par connect_timeout", async () => {
    vi.stubEnv('POSTGRES_URL', NEON_URL);

    await import('./prisma');

    expect(constructed).toEqual([{ datasourceUrl: `${NEON_URL}&connect_timeout=15` }]);
  });

  it('sans POSTGRES_URL (build CI), laisse Prisma lire le schéma au lieu de planter au chargement', async () => {
    vi.stubEnv('POSTGRES_URL', '');

    await import('./prisma');

    expect(constructed).toEqual([undefined]);
  });

  it('garde une seule instance entre deux chargements du module (rechargement à chaud)', async () => {
    vi.stubEnv('POSTGRES_URL', NEON_URL);

    const first = await import('./prisma');
    vi.resetModules();
    const second = await import('./prisma');

    expect(constructed).toHaveLength(1);
    expect(second.prisma).toBe(first.prisma);
  });
});
