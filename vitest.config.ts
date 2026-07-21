import { defineConfig } from "vitest/config";
import path from "path";

// NOTA (03-07-2026): src/__tests__/firestore.rules.test.ts se excluye del
// `npm run test` normal porque necesita el emulador de Firestore (+ Java 21)
// corriendo — sin él, cada test fallaría por error de conexión en vez de
// simplemente no correr. Se ejecuta aparte con `npm run test:rules`
// (ver vitest.rules.config.ts), que levanta el emulador automáticamente.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    exclude: ["src/__tests__/firestore.rules.test.ts"],
    globals: true,
  },
});
