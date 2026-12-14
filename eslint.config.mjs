import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// eslint-config-next 16 exporte directement une flat config : plus besoin de
// FlatCompat ni de @eslint/eslintrc.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Nouvelle règle de eslint-plugin-react-hooks 7 (eslint-config-next 16),
      // en erreur par défaut. Restent trois cas qu'on ne peut pas réécrire sans
      // toucher au comportement : le chargement initial de useFormations, et
      // dans FormationsFilters la lecture des filtres depuis l'URL au montage
      // et la remise à zéro demandée par l'état vide. Les réécrire changerait
      // la synchronisation des filtres avec l'URL : chantier à part, hors de la
      // montée de version. En warn, la règle reste visible sur le nouveau code.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  {
    // Tests unitaires : les mocks et l'accès aux méthodes privées passent par
    // `any`, et les composants de test rendent des <a> bruts, hors routeur Next.
    files: ["**/*.test.ts", "**/*.test.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  // ESLint 9 ne lit pas .gitignore : on y reporte les dossiers générés ou
  // locaux. node_modules et .git sont déjà ignorés par défaut. Les quatre
  // premiers sont les ignores par défaut de eslint-config-next.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
    "playwright-report/**",
    "playwright/.cache/**",
    "playwright/.clerk/**",
    "test-results/**",
    ".vercel/**",
    ".playwright-mcp/**",
    "temp/**",
    // Worktrees locaux (.claude/worktrees) : copies complètes du dépôt.
    ".claude/**",
  ]),
]);

export default eslintConfig;
