/**
 * Configuración SOLO para la auditoría responsive (separada de
 * playwright.config.ts para no mezclarla con los e2e funcionales).
 *
 *   npx playwright test -c playwright.responsive.config.ts
 *
 * Variables: ver e2e/responsive/LEEME.md.
 */
import { defineConfig } from "@playwright/test";
import { DISPOSITIVOS } from "./e2e/responsive/dispositivos";

const baseURL = process.env.RESP_BASE_URL ?? "http://localhost:3000";
const conOscuro = process.env.RESP_OSCURO === "1";

const esquemas: Array<"light" | "dark"> = conOscuro ? ["light", "dark"] : ["light"];

export default defineConfig({
  testDir: "./e2e/responsive",
  outputDir: "./e2e/responsive/informe/resultados",
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: 0,
  timeout: 60_000,
  reporter: [
    ["list"],
    ["html", { outputFolder: "e2e/responsive/informe/html", open: "never" }],
  ],
  use: {
    baseURL,
    locale: "es-CL",
    timezoneId: "America/Santiago",
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
    // Navegador propio (CI o entornos sin descarga): RESP_CHROMIUM=/ruta/a/chrome
    launchOptions: process.env.RESP_CHROMIUM ? { executablePath: process.env.RESP_CHROMIUM } : {},
  },
  projects: DISPOSITIVOS.flatMap((d) =>
    esquemas.map((colorScheme) => ({
      name: colorScheme === "dark" ? `${d.nombre}-oscuro` : d.nombre,
      use: {
        viewport: { width: d.width, height: d.height },
        deviceScaleFactor: d.escala,
        isMobile: d.movil,
        hasTouch: d.movil,
        colorScheme,
      },
    })),
  ),
  webServer: process.env.RESP_SERVIDOR
    ? { command: process.env.RESP_SERVIDOR, url: baseURL, reuseExistingServer: true, timeout: 240_000 }
    : undefined,
});
