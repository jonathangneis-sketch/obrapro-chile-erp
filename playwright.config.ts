import { defineConfig, devices } from '@playwright/test';
import { config as cargarEnv } from 'dotenv';

// Variables de las pruebas E2E (E2E_EMAIL, E2E_PASSWORD, E2E_BASE_URL...) desde `.env.e2e`, y la
// configuración de Firebase desde `.env.local` (solo para saber si el login corre en modo demo).
// Ambos archivos están ignorados por git (`.env*`). Ninguno pisa variables ya definidas en el sistema.
cargarEnv({ path: '.env.e2e', quiet: true });
cargarEnv({ path: '.env.local', quiet: true });

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
// Con E2E_BASE_URL apuntando a otro servidor (p. ej. un despliegue de pruebas) no se levanta `npm run dev`.
const USAR_SERVIDOR_LOCAL = !process.env.E2E_BASE_URL;

/**
 * Proyectos:
 *  - setup    : login real con E2E_EMAIL/E2E_PASSWORD y guardado de la sesión (se omite sin credenciales).
 *  - chromium : pruebas de humo SIN credenciales (e2e/smoke).
 *  - movil    : subconjunto de las de humo marcado con @movil, en viewport de teléfono.
 *  - panel    : pruebas autenticadas (e2e/panel): recorrido de rutas y flujos críticos. Depende de `setup`.
 *
 * Los archivos antiguos de la raíz de e2e/ y de e2e/tests/ no pertenecen a ningún proyecto
 * y por eso no se ejecutan (ver e2e/README.md).
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // `next dev` compila cada ruta bajo demanda y /login tiene límite de solicitudes por minuto: pocos workers.
  workers: process.env.CI ? 1 : 2,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  outputDir: 'test-results',
  use: {
    baseURL: BASE_URL,
    locale: 'es-CL',
    timezoneId: 'America/Santiago',
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testDir: './e2e/setup',
      testMatch: /.*\.setup\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium',
      testDir: './e2e/smoke',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'movil',
      testDir: './e2e/smoke',
      grep: /@movil/,
      use: { ...devices['Pixel 7'] },
    },
    {
      name: 'panel',
      testDir: './e2e/panel',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'emulador',
      testDir: './e2e/emulador',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: USAR_SERVIDOR_LOCAL
    ? {
        command: 'npm run dev',
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        stdout: 'ignore',
        stderr: 'pipe',
      }
    : undefined,
});
