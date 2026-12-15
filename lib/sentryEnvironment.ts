/**
 * Nom d'environnement Sentry d'un déploiement Vercel : `vercel-production` ou `vercel-preview`.
 *
 * C'est le nom que donnaient les SDK 8 à 10. Le SDK 11 utilise par défaut `production` ou
 * `preview` : on garde l'ancien nom pour ne pas couper l'historique des issues, filtres et
 * recherches en deux. Hors Vercel, `undefined` laisse le SDK choisir (NODE_ENV).
 *
 * La variable est passée par l'appelant : VERCEL_ENV côté serveur et edge,
 * NEXT_PUBLIC_VERCEL_ENV côté navigateur (seules les NEXT_PUBLIC_ y sont injectées).
 */
export function sentryEnvironment(vercelEnv: string | undefined): string | undefined {
  return vercelEnv ? `vercel-${vercelEnv}` : undefined;
}
