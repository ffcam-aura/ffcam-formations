import type { Event } from '@sentry/nextjs';

type SdkWithSettings = NonNullable<Event['sdk']> & {
  settings?: { infer_ip?: 'auto' | 'never' };
};

/**
 * Empêche Sentry de conserver l'adresse IP du visiteur (politique de confidentialité :
 * données anonymisées).
 *
 * Le SDK navigateur 8 n'envoie pas l'IP lui-même : c'est le serveur Sentry qui la
 * déduit de la requête pour les événements JavaScript. Le champ `sdk.settings.infer_ip`
 * lui demande de ne pas le faire ; c'est ce que les SDK 10.4 et suivants envoient
 * d'eux-mêmes quand sendDefaultPii vaut false. Le réglage du projet Sentry
 * « Prevent Storing of IP Addresses » reste la garantie côté serveur.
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
