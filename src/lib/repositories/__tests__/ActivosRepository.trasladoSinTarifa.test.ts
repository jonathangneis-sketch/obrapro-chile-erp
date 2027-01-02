/**
 * Auditoría etapa 2 (apoyo, arreglo 1): un traslado con horas de una máquina
 * sin tarifa por hora registraba el uso sin costo, pero la pantalla mostraba
 * «costo imputado». Ahora vuelve `errorImputacion` para que avise.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  recordUsoEquipo: vi.fn(async () => undefined),
  maquina: {} as Record<string, unknown>,
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: vi.fn(),
  addDoc: vi.fn(async () => ({ id: "tr1" })),
  updateDoc: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  serverTimestamp: vi.fn(() => "ts"),
  getDoc: vi.fn(async () => ({ exists: () => true, data: () => m.maquina })),
  runTransaction: vi.fn(),
}));
vi.mock("@/lib/services/activosService", () => ({ activosService: { recordUsoEquipo: m.recordUsoEquipo } }));

import { ActivosRepository, MENSAJE_SIN_TARIFA_HORA } from "../ActivosRepository";

const traslado = {
  maquinariaId: "maq1",
  proyectoId: "p1",
  partidaId: "part1",
  horas: 5,
  responsable: "Ana",
} as unknown as Parameters<ActivosRepository["saveTraslado"]>[1];

describe("saveTraslado con horas", () => {
  beforeEach(() => m.recordUsoEquipo.mockClear());

  it("máquina sin tarifa por hora: registra el uso sin costo y lo avisa", async () => {
    m.maquina = {};
    const r = await new ActivosRepository().saveTraslado("org", traslado);
    expect(m.recordUsoEquipo).toHaveBeenCalledWith(expect.objectContaining({ imputado: false, precioHora: 0 }));
    expect(r.errorImputacion).toBe(MENSAJE_SIN_TARIFA_HORA);
  });

  it("con tarifa en la ficha imputa y no avisa", async () => {
    m.maquina = { precioHora: 20_000 };
    const r = await new ActivosRepository().saveTraslado("org", traslado);
    expect(m.recordUsoEquipo).toHaveBeenCalledWith(expect.objectContaining({ imputado: true, precioHora: 20_000 }));
    expect(r.errorImputacion).toBeUndefined();
  });
});
