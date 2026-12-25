import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { modoEscritura } from "../../scripts/_guardia";

const ENV = ["APLICAR", "CONFIRMAR_PROYECTO", "FIREBASE_PROJECT_ID", "FIRESTORE_EMULATOR_HOST", "FIREBASE_ADMIN_SDK_KEY"];
const argvOriginal = [...process.argv];

beforeEach(() => {
  for (const v of ENV) vi.stubEnv(v, "");
  vi.stubEnv("FIREBASE_PROJECT_ID", "proyecto-falso");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  process.argv = [...argvOriginal];
});

describe("scripts/_guardia — escribir exige --apply y confirmar el proyecto (EST-16)", () => {
  it("por defecto simula", () => {
    expect(modoEscritura("x")).toMatchObject({ aplicar: false, dryRun: true });
  });

  it("con --apply pero sin confirmar el proyecto, aborta", () => {
    process.argv = [...argvOriginal, "--apply"];
    const salir = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("exit");
    }) as never);
    expect(() => modoEscritura("x")).toThrow("exit");
    expect(salir).toHaveBeenCalledWith(1);
  });

  it("con --apply y confirmación correcta, escribe", () => {
    process.argv = [...argvOriginal, "--apply"];
    vi.stubEnv("CONFIRMAR_PROYECTO", "proyecto-falso");
    expect(modoEscritura("x")).toMatchObject({ aplicar: true, dryRun: false });
  });

  it("una confirmación de OTRO proyecto no sirve", () => {
    vi.stubEnv("APLICAR", "true");
    vi.stubEnv("CONFIRMAR_PROYECTO", "otro-proyecto");
    vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("exit");
    }) as never);
    expect(() => modoEscritura("x")).toThrow("exit");
  });

  it("contra el emulador local no pide confirmación", () => {
    vi.stubEnv("APLICAR", "true");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "localhost:8080");
    expect(modoEscritura("x").aplicar).toBe(true);
  });
});

describe("scripts peligrosos: sin UID fijo y sin escribir por defecto", () => {
  it("upgrade_owner.ts no contiene ningún UID fijo", () => {
    const src = readFileSync("scripts/upgrade_owner.ts", "utf-8");
    // Un UID de Firebase tiene 28 caracteres alfanuméricos: no debe haber ninguno literal.
    expect(src).not.toMatch(/['"][A-Za-z0-9]{28}['"]/);
    expect(src).toContain("modoEscritura");
  });

  it.each([
    "scripts/backfill-users-a-usuarios.ts",
    "scripts/backfill-partes-diarios.ts",
    "scripts/backfill-ordenes-compra-organizationId.ts",
    "scripts/backfill-trabajadores-organizacion-a-plana.ts",
    "scripts/migrate-rbac-roles.ts",
  ])("%s simula por defecto", (ruta) => {
    const src = readFileSync(ruta, "utf-8");
    expect(src).toContain("modoEscritura(");
    expect(src).not.toMatch(/process\.env\.DRY_RUN === "true"/);
  });

  it("limpiar-anonimos.cjs borra solo con --apply", () => {
    const src = readFileSync("scripts/limpiar-anonimos.cjs", "utf-8");
    expect(src).toContain('const DRY_RUN = !APLICAR;');
    expect(src).not.toContain('includes("--dry-run")');
  });
});
