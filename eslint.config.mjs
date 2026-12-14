import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// eslint-config-next 15 ne publie qu'une config au format .eslintrc :
// FlatCompat la traduit en flat config (eslint-config-next 16 l'exporte
// directement, ce pont disparaîtra avec la montée vers Next 16).
const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    // Tests unitaires : les mocks et l'accès aux méthodes privées passent par
    // `any`, et les composants de test rendent des <a> bruts, hors routeur Next.
    files: ["**/*.test.ts", "**/*.test.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  {
    // ESLint 9 ne lit pas .gitignore : on y reporte les dossiers générés ou
    // locaux. node_modules et .git sont déjà ignorés par défaut.
    ignores: [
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
    ],
  },
];

export default eslintConfig;
