import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    environment: "node",
    include: ["src/__tests__/storage.rules.test.ts", "src/__tests__/storage.cde.rules.test.ts"],
    globals: true,
    testTimeout: 20000,
  },
});
