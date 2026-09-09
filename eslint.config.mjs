import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Node.js utility scripts (use CommonJS require by design)
    "**/*.cjs",
    "**/*.js",
    "scripts/**",
    "src/scratch/**",
    "functions/**",
    "coverage/**",
    // Claude Code internal directories
    ".claude/**",
  ]),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      "react-hooks/purity": "off",
      "prefer-const": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react/no-unescaped-entities": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/static-components": "warn",
      // Guardián de diseño (CLAUDE.md §1): prohíbe colores estáticos de Tailwind.
      // Usar variables CSS del sistema (var(--bg-surface), etc.). Nivel "warn"
      // para no romper el build con la deuda existente; sube a "error" cuando
      // el conteo llegue a 0.
      "no-restricted-syntax": [
        "warn",
        {
          selector:
            "Literal[value=/\\b(bg-white|text-black|bg-gray-[0-9]|text-gray-[0-9]|bg-slate-[0-9]|text-slate-[0-9])\\b/]",
          message:
            "Color estático de Tailwind prohibido (CLAUDE.md §1). Usa variables CSS del sistema: var(--bg-surface), var(--text-primary), etc.",
        },
        {
          // Solo hex/rgb hardcodeado dentro de arbitrary values (dark:bg-[#0B0F17]).
          // NO marca el uso de tokens via arbitrary value (var + token), que es
          // legítimo. OJO: no escribir aquí ejemplos con sintaxis de clase
          // Tailwind completa — Tailwind v4 escanea TODO el repo (incluido este
          // archivo) y compila cualquier string que parezca clase; un ejemplo
          // con "--..." generaba CSS inválido que rompía el dev server.
          selector: "Literal[value=/(bg|text|border)-\\[#[0-9a-fA-F]/]",
          message:
            "Color hex hardcodeado en arbitrary value prohibido (CLAUDE.md §1). Usa tokens del design system: var(--bg-surface), etc.",
        },
      ],
    },
  }
]);

export default eslintConfig;
