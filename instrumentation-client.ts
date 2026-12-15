// This file configures the initialization of Sentry on the client.
// The config you add here will be used whenever a users loads a page in their browser.
// Next.js le charge avant le code de l'application (remplace sentry.client.config.ts).
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { sentryEnvironment } from "@/lib/sentryEnvironment";
import { dataCollectionWithoutPersonalData, withoutVisitorIp } from "@/lib/sentryPrivacy";

Sentry.init({
  dsn: "https://0873a9ea9013592a56f87c990d08c382@o4508182331654144.ingest.de.sentry.io/4508182334144592",

  // vercel-production / vercel-preview, comme avec les SDK précédents.
  environment: sentryEnvironment(process.env.NEXT_PUBLIC_VERCEL_ENV),

  // Pas de données personnelles des visiteurs chez Sentry (IP, cookies, corps de requête),
  // conformément à la politique de confidentialité. Les traces partent en flux (spans) depuis
  // le SDK 11 : `dataCollection` les couvre, beforeSendTransaction n'y est plus appelé.
  dataCollection: dataCollectionWithoutPersonalData,
  beforeSend: withoutVisitorIp,

  // Pas de pile d'appels artificielle sur captureMessage (défaut du SDK 11) : les messages du
  // logger restent regroupés par texte, comme dans les issues existantes.
  attachStacktrace: false,

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Session Replay désactivé : les replays n'étaient pas consultés et consommaient le quota Sentry

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});

// Trace les navigations du routeur App Router (appelé par Next.js à chaque transition).
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
