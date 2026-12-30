import { defineConfig } from "vitest/config";
import path from "path";

/**
 * Config separada para src/__tests__/firestore.rules.test.ts.
 *
 * Por qué existe aparte de vitest.config.ts: este test necesita el emulador
 * de Firestore real corriendo (no es una unidad pura), así que no puede
 * formar parte de `npm run test` sin forzar a todo el mundo a tener el
 * emulador arriba. Se corre con:
 *
 *   npm run test:rules
 *
 * Requiere Java 21+ instalado localmente (firebase-tools ya no soporta
 * versiones anteriores). El script usa `firebase emulators:exec`, que
 * levanta el emulador, corre este archivo, y lo apaga al terminar.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: [
      "src/__tests__/firestore.rules.test.ts",
      // Pruebas de ataque (auditoría dic-2026): comparten el mismo emulador, se corren en serie.
      "src/__tests__/firestore.rules.ataques.test.ts",
      // N-01 / N-03 (dic-2026): qr_vinculos solo servidor y correos de RR.HH. solo por API.
      "src/__tests__/firestore.rules.seguridad-contactos.test.ts",
    ],
    // Sin el registro interno del SDK: cada denegación esperada imprimía la
    // evaluación completa y el proceso se quedaba sin memoria en GitHub.
    setupFiles: ["./src/__tests__/setup/silenciarFirestoreReglas.ts"],
    fileParallelism: false,
    globals: true,
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
