/**
 * La liquidación manda: la asistencia solo ESTIMA el costo de un trabajador y
 * mes mientras no exista su liquidación. Con datos inventados y un Firestore
 * de cliente simulado.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { docs, escrituras, actualizaciones, liquidacionLegible } = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  escrituras: [] as Array<{ path: string; data: Record<string, unknown> }>,
  actualizaciones: [] as Array<{ path: string; data: Record<string, unknown> }>,
  liquidacionLegible: { v: true },
}));

vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("../base", () => ({ getOrganizationId: vi.fn(async () => "org-1") }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn((_db: unknown, col: string, ...rest: string[]) => ({ path: [col, ...rest].join("/") })),
  getDoc: vi.fn(async (ref: { path: string }) => {
    if (ref.path.startsWith("liquidaciones_sueldo/") && !liquidacionLegible.v) {
      throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
    }
    const d = docs.get(ref.path);
    return { exists: () => !!d, data: () => d };
  }),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  increment: vi.fn((n: number) => ({ __inc: n })),
  updateDoc: vi.fn(),
  setDoc: vi.fn(),
  serverTimestamp: vi.fn(() => "TS"),
  writeBatch: vi.fn(() => ({
    set: (ref: { path: string }, data: Record<string, unknown>) => void escrituras.push({ path: ref.path, data }),
    update: (ref: { path: string }, data: Record<string, unknown>) => void actualizaciones.push({ path: ref.path, data }),
    commit: vi.fn(async () => undefined),
  })),
}));

import { HRRepository } from "../HRRepository";
import type { User } from "firebase/auth";

const usuario = { uid: "u1" } as User;
const reg = (fecha: string, extra: Record<string, unknown> = {}) =>
  ({ trabajadorId: "t1", fecha, estado: "presente", horasOrdinarias: 8, horasExtras: 0, atrasoMinutos: 0, partidaId: "A", sueldoBase: 900_000, ...extra }) as never;
const partidaUpd = () => actualizaciones.filter((a) => a.path.includes("presupuesto_partidas"));

beforeEach(() => {
  docs.clear();
  escrituras.length = 0;
  actualizaciones.length = 0;
  liquidacionLegible.v = true;
});

describe("asistencia diaria: estimar costo solo mientras el mes no está liquidado", () => {
  it("mes sin liquidación: estima y suma a la partida, y guarda el proyecto del día", async () => {
    await new HRRepository().registrarAsistenciaDiaMasivo("p1", [reg("2026-11-02")], usuario);
    const guardado = escrituras[0].data;
    expect(guardado.costoImputado).toBeGreaterThan(0);
    expect(guardado.proyectoId).toBe("p1");
    expect(guardado).not.toHaveProperty("costoReemplazadoPorLiquidacion");
    expect(partidaUpd()).toHaveLength(1);
  });

  it("mes YA liquidado y día nuevo: no suma costo a la partida (evita el doble conteo) y deja la marca", async () => {
    docs.set("liquidaciones_sueldo/t1_2026-11", { estado: "borrador" });
    await new HRRepository().registrarAsistenciaDiaMasivo("p1", [reg("2026-11-20")], usuario);
    expect(escrituras[0].data.costoImputado).toBe(0);
    expect(escrituras[0].data.costoReemplazadoPorLiquidacion).toBe("t1_2026-11");
    expect(partidaUpd()).toHaveLength(0);
  });

  it("día ya reemplazado por la liquidación: corregirlo no vuelve a sumar costo", async () => {
    docs.set("asistencia_diaria/t1_2026-11-02", { costoImputado: 0, partidaId: "A", costoReemplazadoPorLiquidacion: "t1_2026-11" });
    await new HRRepository().registrarAsistenciaDiaMasivo("p1", [reg("2026-11-02", { horasExtras: 2 })], usuario);
    expect(escrituras[0].data.costoImputado).toBe(0);
    expect(escrituras[0].data.costoReemplazadoPorLiquidacion).toBe("t1_2026-11");
    expect(partidaUpd()).toHaveLength(0);
  });

  it("un rol que no puede leer nómina (p. ej. jefe de terreno) sigue guardando asistencia", async () => {
    liquidacionLegible.v = false;
    const r = await new HRRepository().registrarAsistenciaDiaMasivo("p1", [reg("2026-11-02")], usuario);
    expect(r).toHaveLength(1);
    expect(escrituras[0].data.costoImputado).toBeGreaterThan(0);
  });

  it("corregir un día de un mes sin liquidar sigue usando el delta (no apila)", async () => {
    docs.set("asistencia_diaria/t1_2026-11-02", { costoImputado: 40_000, partidaId: "A" });
    await new HRRepository().registrarAsistenciaDiaMasivo("p1", [reg("2026-11-02", { estado: "ausente" })], usuario);
    expect(escrituras[0].data.costoImputado).toBe(0);
    expect(partidaUpd()[0].data).toMatchObject({ costoIncurridoManoObra: { __inc: -40_000 } });
  });
});
