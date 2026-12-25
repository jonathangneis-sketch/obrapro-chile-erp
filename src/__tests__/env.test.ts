import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * `src/env.ts` valida al cargarse. Cada caso reinicia los módulos y fija el
 * entorno para comprobar cuándo se omite la validación.
 */
async function cargarEnv(vars: Record<string, string | undefined>) {
  vi.resetModules();
  for (const k of [
    "FIREBASE_PROJECT_ID",
    "FIREBASE_CLIENT_EMAIL",
    "FIREBASE_PRIVATE_KEY",
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "SKIP_ENV_VALIDATION",
    "NEXT_PHASE",
    "VERCEL_ENV",
  ]) {
    vi.stubEnv(k, vars[k] ?? "");
    if (vars[k] === undefined) delete process.env[k];
  }
  return import("../env");
}

const CLIENTE = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "clave-publica-de-prueba",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "proyecto-de-prueba",
};

describe("src/env.ts", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("falla sin credenciales de servidor en ejecución normal", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(cargarEnv({ ...CLIENTE })).rejects.toThrow("Invalid environment variables");
  });

  it("no exige credenciales de servidor al COMPILAR una vista previa", async () => {
    await expect(
      cargarEnv({ ...CLIENTE, NEXT_PHASE: "phase-production-build", VERCEL_ENV: "preview" }),
    ).resolves.toBeDefined();
  });

  it("sigue estricto al compilar PRODUCCIÓN", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      cargarEnv({ ...CLIENTE, NEXT_PHASE: "phase-production-build", VERCEL_ENV: "production" }),
    ).rejects.toThrow("Invalid environment variables");
  });

  it("sigue estricto EN EJECUCIÓN de una vista previa (no es fase de build)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      cargarEnv({ ...CLIENTE, VERCEL_ENV: "preview", NEXT_PHASE: "phase-production-server" }),
    ).rejects.toThrow("Invalid environment variables");
  });

  it("SKIP_ENV_VALIDATION=1 sigue funcionando (CI)", async () => {
    await expect(cargarEnv({ SKIP_ENV_VALIDATION: "1" })).resolves.toBeDefined();
  });
});
