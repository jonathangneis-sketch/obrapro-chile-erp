import { configDefaults, defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    // Las pruebas de firma generan pares RSA de 2048 bits y certificados P12 en
    // memoria. Con la suite completa en paralelo superan los 5 s por defecto y
    // fallaban de forma intermitente por timeout, no por un error real.
    testTimeout: 20_000,
    hookTimeout: 20_000,
    // Se parte de configDefaults.exclude: definir `exclude` REEMPLAZA los
    // defaults de Vitest en vez de sumarse a ellos.
    exclude: [
      ...configDefaults.exclude,
      ".claude/**",
      ".worktrees/**",
      ".next/**",
      "_to_delete/**",
      // Playwright: se corren con `npm run test:e2e`, no con Vitest.
      "e2e/**",
      // Necesita el emulador de Firestore: `npm run test:rules`
      // (vitest.rules.config.ts). Sacarlo de aquí NO lo exime de correrse.
      "src/__tests__/firestore.rules.test.ts",
      // Necesita el emulador de Storage: `npm run test:storage-rules`.
      "src/__tests__/storage.rules.test.ts",
      // Pruebas de ataque contra los emuladores (Firestore y Storage): `npm run test:rules` y `npm run test:storage-rules`.
      "src/__tests__/firestore.rules.ataques.test.ts",
      "src/__tests__/firestore.rules.seguridad-contactos.test.ts",
      "src/__tests__/firestore.rules.roles.test.ts",
      "src/__tests__/storage.rules.ataques.test.ts",
      // Idem (necesita Firestore y Storage a la vez): `npm run test:storage-rules`.
      "src/__tests__/storage.cde.rules.test.ts",
    ],
    coverage: {
      provider: "v8",
      // Vitest 4 solo cuenta lo que las pruebas cargan salvo que se le diga: sin
      // esto el porcentaje dejaría de ver los archivos sin ninguna prueba.
      include: ["src/**/*.{ts,tsx}"],
      reporter: ["text", "lcov"],
      // Umbral tipo trinquete: es la cobertura REAL medida al activar el
      // proveedor v8 (6-nov-2026: 13,03 % de líneas, 397 archivos / 4.608
      // pruebas en verde). Antes decía 80 %, pero nunca se aplicó porque
      // @vitest/coverage-v8 no estaba instalado y el CI caía antes de medir.
      // Regla: este número solo sube. Cuando la cobertura real crezca, se
      // actualiza al nuevo piso; nunca se baja para "hacer pasar" el CI.
      thresholds: {
        lines: 13,
      },
    },
  },
});
