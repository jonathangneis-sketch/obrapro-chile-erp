/** Un contrato vigente deja la ficha al día en la misma escritura; un borrador no la toca. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ escrituras: [] as Array<[string, Record<string, unknown>]>, contrato: {} as Record<string, unknown> }));
vi.mock("@/lib/firebase", () => ({ db: {}, auth: {}, storage: {} }));
vi.mock("firebase/firestore", async (original) => ({
  ...(await original<object>()),
  collection: (_db: unknown, c: string) => ({ ruta: c }),
  doc: (a: { ruta?: string }, c?: string, id?: string) => ({ ruta: c ? `${c}/${id}` : `${a.ruta}/nuevo`, id: id ?? "nuevo" }),
  getDoc: async () => ({ exists: () => true, data: () => h.contrato }),
  serverTimestamp: () => "TS",
  deleteField: () => "BORRAR",
  writeBatch: () => {
    const lote: typeof h.escrituras = [];
    const op = (ref: { ruta: string }, d: Record<string, unknown>) => void lote.push([ref.ruta, d]);
    return { set: op, update: op, commit: async () => void h.escrituras.push(...lote) };
  },
}));

import { RRHHDocumentosRepository } from "../RRHHDocumentosRepository";

const ts = (iso: string) => ({ toMillis: () => Date.parse(iso) });
const contrato = {
  trabajadorId: "t1", tipoContrato: "indefinido", estadoContrato: "vigente", sueldoBase: 950_000, fechaInicio: ts("2026-01-05T15:00:00Z"),
};
const ficha = () => h.escrituras.find(([r]) => r === "trabajadores/t1")?.[1];

beforeEach(() => {
  h.escrituras = [];
  h.contrato = { ...contrato, estadoContrato: "borrador" };
});

describe("contrato vigente → ficha", () => {
  it("al crearlo vigente copia tipo y sueldo, y quita el término de un plazo fijo anterior", async () => {
    await RRHHDocumentosRepository.crearContrato("org1", contrato);
    expect(ficha()).toEqual({ tipoContrato: "indefinido", sueldoBase: 950_000, fechaTermino: "BORRAR" });
  });

  it("un borrador no toca la ficha; al aprobarlo, sí", async () => {
    await RRHHDocumentosRepository.crearContrato("org1", { ...contrato, estadoContrato: "borrador" });
    expect(ficha()).toBeUndefined();
    await RRHHDocumentosRepository.aprobarContratoParaFirma("c1");
    expect(h.escrituras.at(-2)?.[1]).toMatchObject({ estadoContrato: "vigente" });
    expect(ficha()).toMatchObject({ sueldoBase: 950_000 });
  });
});
