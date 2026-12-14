import { describe, it, expect, vi, beforeAll } from 'vitest';

describe('serverEnvSchema.CRON_SECRET', () => {
  let schema: typeof import('./env')['serverEnvSchema']['CRON_SECRET'];

  beforeAll(async () => {
    // createEnv valide tout l'environnement au chargement du module : on ne
    // teste ici que le schéma, sans fournir les autres variables.
    vi.stubEnv('SKIP_ENV_VALIDATION', '1');
    ({ serverEnvSchema: { CRON_SECRET: schema } } = await import('./env'));
  });

  it('refuse un secret de moins de 32 caractères', () => {
    expect(schema.safeParse('a'.repeat(31)).success).toBe(false);
  });

  it('accepte un secret de 32 caractères ou plus', () => {
    expect(schema.safeParse('a'.repeat(32)).success).toBe(true);
    expect(schema.safeParse('a'.repeat(64)).success).toBe(true);
  });

  it('reste facultatif (absent en preview, les crons répondent alors 401)', () => {
    expect(schema.safeParse(undefined).success).toBe(true);
  });
});
