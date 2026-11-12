import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * ObraPro Chile — aprobarEDP() (lib/services/edpService.ts) NUNCA estaba
 * cableado a ninguna pantalla (confirmado en auditoría 4-ago-2026) ni tenía
 * tests propios: el único botón de aprobación real (EstadosPagoView
 * "Avanzar") hacía un `updateEstadoDePago` a mano y se saltaba por completo
 * el bloqueo de Compliance F30-1 (Ley 20.123, Responsabilidad Solidaria) y
 * el sellado de `cantidadFacturada` en las partidas. Este archivo fija el
 * comportamiento correcto de la función ahora que sí está cableada.
 */

vi.mock("@/lib/firebase", () => ({ db: {} }));

type Doc = Record<string, unknown>;
const store: Record<string, Record<string, Doc>> = {};

function docRef(...segments: string[]) {
  // Firma real: doc(db, "proyectos", proyectoId, "estados_de_pago", edpId)
  // → los segmentos [1..] (sin el db) forman la ruta.
  const [coll, id] = [segments.slice(0, -1).join("/"), segments[segments.length - 1]];
  return { __coll: coll, __id: id };
}

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn((_db: unknown, ...segments: string[]) => docRef(...segments)),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  writeBatch: vi.fn(),
  serverTimestamp: vi.fn(() => "SERVER_TS"),
  increment: vi.fn((n: number) => ({ __increment__: n })),
  runTransaction: vi.fn(
    async (
      _db: unknown,
      cb: (tx: {
        get: (ref: { __coll: string; __id: string }) => Promise<{
          exists: () => boolean;
          data: () => Doc;
        }>;
        update: (ref: { __coll: string; __id: string }, data: Doc) => void;
      }) => Promise<void>,
    ) => {
      const tx = {
        get: async (ref: { __coll: string; __id: string }) => {
          const data = store[ref.__coll]?.[ref.__id];
          return { exists: () => data !== undefined, data: () => data as Doc };
        },
        set: (ref: { __coll: string; __id: string }, data: Doc) => {
          store[ref.__coll] ??= {};
          store[ref.__coll][ref.__id] = data;
        },
        update: (ref: { __coll: string; __id: string }, data: Doc) => {
          const cur = store[ref.__coll]?.[ref.__id] ?? {};
          const next = { ...cur };
          for (const [k, v] of Object.entries(data)) {
            const inc = v as { __increment__?: number };
            next[k] =
              inc && typeof inc === "object" && "__increment__" in inc
                ? ((cur[k] as number) ?? 0) + (inc.__increment__ as number)
                : v;
          }
          store[ref.__coll] ??= {};
          store[ref.__coll][ref.__id] = next;
        },
      };
      await cb(tx);
    },
  ),
}));

import { aprobarEDP } from "@/lib/services/edpService";

const PROYECTO = "proyecto-1";
const EDP_COLL = `proyectos/${PROYECTO}/estados_de_pago`;
const SUB_COLL = `proyectos/${PROYECTO}/subcontratos`;
const PARTIDA_COLL = `proyectos/${PROYECTO}/presupuesto_partidas`;

describe("aprobarEDP — gate F30-1 y sellado de cantidadFacturada", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    store[EDP_COLL] = {};
    store[SUB_COLL] = {};
    store[PARTIDA_COLL] = {};
  });

  it("bloquea la aprobación si el subcontratista NO tiene F30-1 al día (Responsabilidad Solidaria)", async () => {
    store[EDP_COLL]["edp-1"] = {
      flujoEstado: "enviado",
      subcontratoId: "sub-1",
      lineas: [],
    };
    store[SUB_COLL]["sub-1"] = { razonSocial: "Sub A", tieneF30_1AlDia: false };

    await expect(aprobarEDP(PROYECTO, "edp-1", "uid-owner")).rejects.toThrow(
      /ComplianceError.*F30-1/,
    );
    // No debe haber avanzado el estado pese al intento.
    expect(store[EDP_COLL]["edp-1"].flujoEstado).toBe("enviado");
  });

  it("aprueba y sella cantidadFacturada cuando el subcontratista SÍ tiene F30-1 al día", async () => {
    store[EDP_COLL]["edp-1"] = {
      flujoEstado: "enviado",
      subcontratoId: "sub-1",
      lineas: [{ partidaId: "part-1", cantidadEjecutadaPeriodo: 25 }],
    };
    store[SUB_COLL]["sub-1"] = { razonSocial: "Sub A", tieneF30_1AlDia: true };
    store[PARTIDA_COLL]["part-1"] = { cantidadFacturada: 10 };

    await aprobarEDP(PROYECTO, "edp-1", "uid-owner");

    expect(store[EDP_COLL]["edp-1"].flujoEstado).toBe("aprobado_mandante");
    expect(store[EDP_COLL]["edp-1"].aprobadoPor).toBe("uid-owner");
    // 10 (previo) + 25 (periodo) = 35 — el próximo EDP no debe recobrar esto.
    expect(store[PARTIDA_COLL]["part-1"].cantidadFacturada).toBe(35);
  });

  it("crea la cuenta por cobrar en la misma transacción, con id determinista", async () => {
    store[EDP_COLL]["edp-9"] = { flujoEstado: "enviado", lineas: [] };
    await aprobarEDP(PROYECTO, "edp-9", "uid-owner", { edpId: "edp-9", montoTotal: 119 });
    expect(store["cuentas_por_cobrar"][`edp_${PROYECTO}_edp-9`]).toMatchObject({ edpId: "edp-9", montoTotal: 119 });
  });

  it("si la aprobación falla (F30-1), tampoco se crea la cuenta por cobrar", async () => {
    store[EDP_COLL]["edp-8"] = { flujoEstado: "enviado", subcontratoId: "sub-x", lineas: [] };
    store[SUB_COLL]["sub-x"] = { tieneF30_1AlDia: false };
    await expect(aprobarEDP(PROYECTO, "edp-8", "uid-owner", { edpId: "edp-8" })).rejects.toThrow(/F30-1/);
    expect(store["cuentas_por_cobrar"]?.[`edp_${PROYECTO}_edp-8`]).toBeUndefined();
  });

  it("permite aprobar un EDP manual sin subcontratoId (compliance no aplica)", async () => {
    store[EDP_COLL]["edp-2"] = { flujoEstado: "borrador", lineas: [] };

    await aprobarEDP(PROYECTO, "edp-2", "uid-owner");

    expect(store[EDP_COLL]["edp-2"].flujoEstado).toBe("aprobado_mandante");
  });

  it("rechaza aprobar un EDP que ya está aprobado o facturado", async () => {
    store[EDP_COLL]["edp-3"] = { flujoEstado: "facturado", lineas: [] };

    await expect(aprobarEDP(PROYECTO, "edp-3", "uid-owner")).rejects.toThrow(
      /Borrador o Enviado/,
    );
  });

  it("rechaza aprobar un EDP inexistente", async () => {
    await expect(aprobarEDP(PROYECTO, "no-existe", "uid-owner")).rejects.toThrow(
      /no encontrado/,
    );
  });
});
