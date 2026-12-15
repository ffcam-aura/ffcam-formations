// @vitest-environment node
// En environnement node, @sentry/nextjs se résout vers le SDK serveur : on y teste le filtrage
// réel des en-têtes, celui qui alimente les attributs http.*.header.* des spans.
import { describe, it, expect } from 'vitest';
import { httpHeadersToSpanAttributes, type Event } from '@sentry/nextjs';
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
});

// Réglages tels que le SDK les lit après résolution (seuls cookies et httpHeaders servent ici).
const resolvedDataCollection = dataCollectionWithoutPersonalData as Parameters<
  typeof httpHeadersToSpanAttributes
>[1];

// En-têtes ajoutés par Vercel à chaque requête, avec l'IP, la localisation ou l'empreinte TLS
// du visiteur (valeurs d'exemple).
const VISITOR_HEADERS: Record<string, string> = {
  'x-vercel-proxied-for': '203.0.113.7',
  'x-vercel-forwarded-for': '203.0.113.7',
  'x-forwarded-for': '203.0.113.7, 198.51.100.1',
  'x-real-ip': '203.0.113.7',
  forwarded: 'for=203.0.113.7;proto=https',
  'x-vercel-ip-city': 'Grenoble',
  'x-vercel-ip-latitude': '45.1885',
  'x-vercel-ip-longitude': '5.7245',
  'x-vercel-ip-postal-code': '38000',
  'x-vercel-ip-country': 'FR',
  'x-vercel-ip-country-region': 'ARA',
  'x-vercel-ip-timezone': 'Europe/Paris',
  'x-vercel-ip-as-number': '3215',
  'x-vercel-ja4-digest': 't13d1516h2_8daaf6152771_02713d6af862',
};

function headerAttributes(headers: Record<string, string>, lifecycle: 'request' | 'response') {
  return httpHeadersToSpanAttributes(headers, resolvedDataCollection, lifecycle);
}

describe('filtrage des en-têtes HTTP par le SDK Sentry', () => {
  it.each(Object.keys(VISITOR_HEADERS))(
    "n'envoie pas la valeur de l'en-tête de requête %s",
    (name) => {
      const attributes = headerAttributes({ [name]: VISITOR_HEADERS[name] }, 'request');
      expect(attributes).toEqual({ [`http.request.header.${name}`]: ['[Filtered]'] });
    },
  );

  it("ignore la casse des noms d'en-têtes", () => {
    const attributes = headerAttributes({ 'X-Vercel-Proxied-For': '203.0.113.7' }, 'request');
    expect(attributes).toEqual({ 'http.request.header.x-vercel-proxied-for': ['[Filtered]'] });
  });

  it('garde les en-têtes de requête utiles au diagnostic', () => {
    const useful = {
      host: 'ffcam-formations.vercel.app',
      'x-forwarded-host': 'ffcam-formations.vercel.app',
      'user-agent': 'Mozilla/5.0',
      accept: 'text/html',
      'accept-language': 'fr-FR',
      'content-type': 'application/json',
      referer: 'https://ffcam-formations.vercel.app/',
      'x-matched-path': '/formation/[slug]',
    };
    const attributes = headerAttributes(useful, 'request');
    for (const [name, value] of Object.entries(useful)) {
      expect(attributes[`http.request.header.${name}`]).toEqual([value]);
    }
  });

  it("n'envoie aucun cookie", () => {
    const attributes = headerAttributes({ cookie: '__session=abc; theme=dark' }, 'request');
    expect(attributes).toEqual({});
  });

  // Les en-têtes de réponse et les paramètres d'URL gardent une liste noire : chaque en-tête
  // portant l'IP ou la localisation du visiteur doit y correspondre à au moins un terme.
  it.each(Object.keys(VISITOR_HEADERS))(
    "n'envoie pas la valeur de l'en-tête de réponse %s",
    (name) => {
      const attributes = headerAttributes({ [name]: VISITOR_HEADERS[name] }, 'response');
      expect(attributes).toEqual({ [`http.response.header.${name}`]: ['[Filtered]'] });
    },
  );

  it('garde les en-têtes de réponse ordinaires', () => {
    const attributes = headerAttributes({ 'content-type': 'text/html', 'cache-control': 'no-store' }, 'response');
    expect(attributes).toEqual({
      'http.response.header.content-type': ['text/html'],
      'http.response.header.cache-control': ['no-store'],
    });
  });

  it("applique aux paramètres d'URL la même liste que pour les en-têtes de réponse", () => {
    expect(dataCollectionWithoutPersonalData.urlQueryParams).toEqual(
      (dataCollectionWithoutPersonalData.httpHeaders as { response: unknown }).response,
    );
  });
});
