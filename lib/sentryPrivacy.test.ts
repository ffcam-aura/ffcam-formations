import { describe, it, expect } from 'vitest';
import type { Event } from '@sentry/nextjs';
import { dataCollectionWithoutPersonalData, withoutVisitorIp } from './sentryPrivacy';

type WithSettings = { settings?: { infer_ip?: string } };

describe('withoutVisitorIp', () => {
  it("demande au serveur Sentry de ne pas déduire l'IP du visiteur", () => {
    const event = withoutVisitorIp({ message: 'boom' } as Event);
    expect((event.sdk as WithSettings).settings?.infer_ip).toBe('never');
  });

  it('conserve les informations SDK existantes', () => {
    const event = withoutVisitorIp({
      sdk: { name: 'sentry.javascript.nextjs', version: '11.24.0', integrations: ['BrowserTracing'] },
    } as Event);

    expect(event.sdk).toMatchObject({
      name: 'sentry.javascript.nextjs',
      version: '11.24.0',
      integrations: ['BrowserTracing'],
    });
    expect((event.sdk as WithSettings).settings?.infer_ip).toBe('never');
  });

  it("retire une adresse IP déjà présente dans l'utilisateur", () => {
    const event = withoutVisitorIp({ user: { id: 'u1', ip_address: '{{auto}}' } } as Event);
    expect(event.user).toEqual({ id: 'u1' });
  });
});

describe('dataCollectionWithoutPersonalData', () => {
  // Le SDK 11 collecte tout cela par défaut : chaque catégorie doit être fermée explicitement.
  it("ne collecte ni l'utilisateur, ni les cookies, ni les corps de requête", () => {
    expect(dataCollectionWithoutPersonalData).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      databaseQueryData: false,
      queues: false,
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      graphQL: { document: false, variables: false },
    });
  });

  it("filtre les en-têtes et paramètres d'URL qui portent l'IP du visiteur", () => {
    const deny = ['forwarded', '-ip', 'remote-', 'via', '-user'];
    expect(dataCollectionWithoutPersonalData.httpHeaders).toEqual({
      request: { deny },
      response: { deny },
    });
    expect(dataCollectionWithoutPersonalData.urlQueryParams).toEqual({ deny });
  });
});
