// This file configures the initialization of Sentry on the client.
// The config you add here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { withoutVisitorIp } from "@/lib/sentryPrivacy";

Sentry.init({
  // Pas d'adresse IP des visiteurs chez Sentry (erreurs et traces), conformément
  // à la politique de confidentialité.
  beforeSend: withoutVisitorIp,
  beforeSendTransaction: withoutVisitorIp,

  dsn: "https://0873a9ea9013592a56f87c990d08c382@o4508182331654144.ingest.de.sentry.io/4508182334144592",

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Session Replay désactivé : les replays n'étaient pas consultés et consommaient le quota Sentry

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});
