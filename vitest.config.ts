import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    exclude: ["node_modules", ".claude/**", "dist", ".next"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      lines: 80,
    },
  },
});
