import { defineConfig } from "vitest/config";
import path from "path";

/**
 * Config TEMPORAL para correr la suite dentro del sandbox Linux de Claude.
 *
 * Idéntica a `vitest.config.ts` salvo por `css.postcss` inline: sin eso, Vite
 * carga `postcss.config.mjs` → `@tailwindcss/postcss` → `lightningcss`, que
 * necesita un binario nativo `.node` de Linux que no está presente (los
 * node_modules se instalaron desde Windows). Los tests son de lógica pura y no
 * renderizan CSS, así que saltarse PostCSS no cambia lo que se está probando.
 *
 * NO usar en la máquina del usuario: ahí `npm run test` funciona tal cual.
 * Este archivo se puede borrar sin consecuencias.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  css: {
    postcss: { plugins: [] },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    exclude: ["src/__tests__/firestore.rules.test.ts"],
    globals: true,
  },
});
