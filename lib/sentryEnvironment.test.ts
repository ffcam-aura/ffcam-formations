import { describe, it, expect } from 'vitest';
import { sentryEnvironment } from './sentryEnvironment';

describe('sentryEnvironment', () => {
  it('garde le nom des SDK 8 à 10 sur Vercel', () => {
    expect(sentryEnvironment('production')).toBe('vercel-production');
    expect(sentryEnvironment('preview')).toBe('vercel-preview');
  });

  it('laisse le SDK choisir hors Vercel', () => {
    expect(sentryEnvironment(undefined)).toBeUndefined();
    expect(sentryEnvironment('')).toBeUndefined();
  });
});
