// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to the Vercel Edge Runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { sentryEnvironment } from "@/lib/sentryEnvironment";
import { dataCollectionWithoutPersonalData } from "@/lib/sentryPrivacy";

Sentry.init({
  dsn: "https://0873a9ea9013592a56f87c990d08c382@o4508182331654144.ingest.de.sentry.io/4508182334144592",

  // vercel-production / vercel-preview, comme avec les SDK précédents (SENTRY_ENVIRONMENT
  // reste prioritaire).
  environment: process.env.SENTRY_ENVIRONMENT || sentryEnvironment(process.env.VERCEL_ENV),

  // Ni IP, ni cookies, ni corps de requête, ni paramètres SQL : réglages des SDK précédents,
  // que le SDK 11 n'applique plus par défaut.
  dataCollection: dataCollectionWithoutPersonalData,

  // Pas de pile d'appels artificielle sur captureMessage (défaut du SDK 11) : les messages du
  // logger restent regroupés par texte, comme dans les issues existantes.
  attachStacktrace: false,

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});
