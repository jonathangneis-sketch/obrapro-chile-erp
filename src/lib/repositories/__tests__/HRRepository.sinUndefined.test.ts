/**
 * Regresión (21-oct-2026): guardar una liquidación o una asistencia con un
 * campo opcional en `undefined` (p. ej. `proyectoId` de un trabajador sin obra)
 * hacía fallar `WriteBatch.set()` con "Unsupported field value: undefined" y
 * la nómina no se podía cerrar. El repositorio debe quitar esas claves antes
 * de escribir.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const escrituras: Array<{ ref: unknown; data: Record<string, unknown> }> = [];

vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("../base", () => ({
  getOrganizationId: vi.fn(async () => "org-1"),
}));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDoc: vi.fn(async () => ({ exists: () => false, data: () => ({}) })),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  increment: vi.fn(),
  updateDoc: vi.fn(),
  setDoc: vi.fn(),
  serverTimestamp: vi.fn(() => "SERVER_TS"),
  writeBatch: vi.fn(() => ({
    set: (ref: unknown, data: Record<string, unknown>) => {
      escrituras.push({ ref, data });
    },
    update: vi.fn(),
    commit: vi.fn(async () => undefined),
  })),
}));

import { HRRepository } from "../HRRepository";
import type { User } from "firebase/auth";

const usuario = { uid: "u1" } as User;

function tieneUndefined(v: unknown): boolean {
  if (v === undefined) return true;
  if (Array.isArray(v)) return v.some(tieneUndefined);
  if (
    v &&
    typeof v === "object" &&
    Object.getPrototypeOf(v) === Object.prototype
  ) {
    return Object.values(v).some(tieneUndefined);
  }
  return false;
}

describe("HRRepository — nunca escribe campos undefined", () => {
  beforeEach(() => {
    escrituras.length = 0;
  });

  it("saveLiquidacion omite proyectoId cuando viene undefined", async () => {
    const repo = new HRRepository();
    await repo.saveLiquidacion(
      {
        trabajadorId: "Tfml2yZ053bIlDibHgRl",
        periodo: "2026-10",
        proyectoId: undefined,
      } as never,
      usuario,
    );

    expect(escrituras).toHaveLength(1);
    expect(escrituras[0].data).not.toHaveProperty("proyectoId");
    expect(tieneUndefined(escrituras[0].data)).toBe(false);
    expect(escrituras[0].data.organizationId).toBe("org-1");
  });

  it("saveLiquidacion conserva proyectoId cuando sí existe", async () => {
    const repo = new HRRepository();
    await repo.saveLiquidacion(
      { trabajadorId: "t1", periodo: "2026-10", proyectoId: "p1" } as never,
      usuario,
    );
    expect(escrituras[0].data.proyectoId).toBe("p1");
  });
});
