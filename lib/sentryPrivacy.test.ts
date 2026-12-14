import { describe, it, expect } from 'vitest';
import type { Event } from '@sentry/nextjs';
import { withoutVisitorIp } from './sentryPrivacy';

type WithSettings = { settings?: { infer_ip?: string } };

describe('withoutVisitorIp', () => {
  it("demande au serveur Sentry de ne pas déduire l'IP du visiteur", () => {
    const event = withoutVisitorIp({ message: 'boom' } as Event);
    expect((event.sdk as WithSettings).settings?.infer_ip).toBe('never');
  });

  it('conserve les informations SDK existantes', () => {
    const event = withoutVisitorIp({
      sdk: { name: 'sentry.javascript.nextjs', version: '8.55.0', integrations: ['BrowserTracing'] },
    } as Event);

    expect(event.sdk).toMatchObject({
      name: 'sentry.javascript.nextjs',
      version: '8.55.0',
      integrations: ['BrowserTracing'],
    });
    expect((event.sdk as WithSettings).settings?.infer_ip).toBe('never');
  });

  it("retire une adresse IP déjà présente dans l'utilisateur", () => {
    const event = withoutVisitorIp({ user: { id: 'u1', ip_address: '{{auto}}' } } as Event);
    expect(event.user).toEqual({ id: 'u1' });
  });
});
