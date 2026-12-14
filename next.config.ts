import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
// For all available options, see:
// https://github.com/getsentry/sentry-webpack-plugin#options

org: "comite-regional-ffcam-aura",
project: "ffcam-formations-prod",

// Only print logs for uploading source maps in CI
silent: !process.env.CI,

// Source maps et release seulement pour les builds Vercel (VERCEL=1) : un build
// local ou de CI ne doit rien publier dans le projet Sentry de prod. Hors Vercel,
// `upload: false` ne génère pas non plus de source maps. Sur Vercel, celles du
// navigateur sont « hidden » et supprimées du build après l'envoi.
sourcemaps: {
  upload: !!process.env.VERCEL,
},
release: {
  create: !!process.env.VERCEL,
  // Le SDK 11 crée un deploy Sentry à chaque build Vercel, avec l'environnement
  // production/preview au lieu de vercel-production/vercel-preview que portent
  // les événements. Les SDK précédents n'en créaient pas : on garde ce comportement.
  deploy: false,
},

// For all available options, see:
// https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

// Upload a larger set of source maps for prettier stack traces (increases build time)
widenClientFileUpload: true,

// Automatically annotate React components to show their full name in breadcrumbs and session replay
reactComponentAnnotation: {
enabled: true,
},

// Route browser requests to Sentry through the app to circumvent ad-blockers.
// This can increase your server load as well as your hosting bill.
// Depuis le SDK 11, ces requêtes passent par le proxy (proxy.ts) : clerkMiddleware ne
// protège que /notifications, il les laisse passer. Option dépréciée en 11.x
// (remplacée par `tunnel: true` + serveTunnelIntegration()), toujours fonctionnelle.
tunnelRoute: "/monitoring",

// Automatically tree-shake Sentry logger statements to reduce bundle size
bundleSizeOptimizations: {
  excludeDebugStatements: true,
},
});