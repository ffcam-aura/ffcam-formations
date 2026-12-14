import type { BrowserOptions, Event } from '@sentry/nextjs';

// Type commun aux SDK navigateur, serveur et edge (non réexporté par @sentry/nextjs).
type DataCollection = NonNullable<BrowserOptions['dataCollection']>;

type SdkWithSettings = NonNullable<Event['sdk']> & {
  settings?: { infer_ip?: 'auto' | 'never' };
};

// En-têtes de requête dont la valeur part chez Sentry ; les autres y arrivent en « [Filtered] ».
// Liste blanche, car Vercel ajoute à chaque requête des en-têtes qui portent l'IP du visiteur
// sous des noms variés (x-vercel-proxied-for, x-vercel-forwarded-for, x-real-ip...), sa
// localisation (x-vercel-ip-city, x-vercel-ip-postal-code...) ou son empreinte TLS
// (x-vercel-ja4-digest), et peut en ajouter d'autres. Le SDK compare par sous-chaîne sans tenir
// compte de la casse : « accept » couvre accept-language, « host » couvre x-forwarded-host.
const ALLOWED_REQUEST_HEADERS = ['accept', 'content-type', 'host', 'referer', 'user-agent', 'x-matched-path'];

// En-têtes de réponse et paramètres d'URL qui peuvent porter l'IP ou l'identité du visiteur
// (comparaison par sous-chaîne, comme ci-dessus).
const IDENTIFYING_KEYS = ['forwarded', 'proxied', '-ip', 'remote-', 'via', '-user', 'ja4'];

/**
 * Données collectées par les SDK Sentry (navigateur, serveur, edge) : les réglages par défaut des
 * versions 8 à 10 (`sendDefaultPii` à false), conformément à la politique de confidentialité.
 *
 * Depuis le SDK 11, `sendDefaultPii` n'existe plus et `dataCollection` laissé vide collecte
 * beaucoup plus : IP et utilisateur, cookies, corps des requêtes et des réponses, paramètres des
 * requêtes SQL. Ce réglage doit donc être passé explicitement à chaque `Sentry.init`.
 *
 * Le SDK 11 ajoute aussi les en-têtes de requête à chaque span serveur et middleware
 * (attributs `http.request.header.*`) : `httpHeaders.request` en liste blanche garde l'IP et la
 * localisation du visiteur hors de ces spans comme des erreurs serveur.
 *
 * `userInfo: false` empêche aussi le serveur Sentry de déduire l'IP (`infer_ip: never`), pour
 * les erreurs comme pour les spans envoyés en flux par le navigateur.
 */
export const dataCollectionWithoutPersonalData: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { allow: ALLOWED_REQUEST_HEADERS },
    response: { deny: IDENTIFYING_KEYS },
  },
  httpBodies: [],
  urlQueryParams: { deny: IDENTIFYING_KEYS },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
};

/**
 * Empêche Sentry de conserver l'adresse IP du visiteur (politique de confidentialité :
 * données anonymisées), en complément de `dataCollectionWithoutPersonalData`.
 *
 * Le SDK navigateur n'envoie pas l'IP lui-même : c'est le serveur Sentry qui la déduit de la
 * requête pour les événements JavaScript. Le champ `sdk.settings.infer_ip` lui demande de ne pas
 * le faire ; le SDK 11 l'envoie déjà de lui-même quand `dataCollection.userInfo` vaut false, ce
 * hook le garantit même si ce réglage change. Le réglage du projet Sentry « Prevent Storing of
 * IP Addresses » reste la garantie côté serveur.
 */
export function withoutVisitorIp<T extends Event>(event: T): T {
  const sdk: SdkWithSettings = { ...event.sdk };
  sdk.settings = { ...sdk.settings, infer_ip: 'never' };
  event.sdk = sdk;

  if (event.user && 'ip_address' in event.user) {
    delete event.user.ip_address;
  }
  return event;
}
