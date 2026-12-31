import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {} }));

type Doc = Record<string, unknown>;
const store: Record<string, Record<string, Doc>> = {};

vi.mock("@/lib/finance/application/CostLedgerApplicationService", () => {
  return {
    // `function` y no flecha: el servicio hace `new`, y Vitest 4 construye con la implementación.
    CostLedgerApplicationService: vi.fn().mockImplementation(function () {
      return {
        recordActualCost: vi.fn().mockResolvedValue({ status: "CREATED", idempotencyKey: "test-key" }),
      };
    }),
  };
});
vi.mock("@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository", () => {
  return {
    FirestoreCostLedgerRepository: vi.fn()
  };
});

function docRef(...segments: string[]) {
  if (segments.length === 1) {
    const path = segments[0];
    if (typeof path === "string" && path.includes("/")) {
      const id = `gen-${Math.random().toString(36).slice(2, 9)}`;
      return { __coll: path, __id: id };
    }
  }
  const [coll, id] = [segments.slice(0, -1).join("/"), segments[segments.length - 1]];
  return { __coll: coll, __id: id };
}

vi.mock("firebase/firestore", async (importOriginal) => {
  // `importOriginal()` devuelve `unknown` si no se le pasa el tipo del módulo,
  // y el spread de un `unknown` no compila (TS2698). Se parametriza con el
  // módulo real — patrón canónico de Vitest para mocks parciales.
  const actual = await importOriginal<typeof import("firebase/firestore")>();
  return {
    ...actual,
    collection: vi.fn((_db: unknown, ...segments: string[]) => {
      if (typeof _db === "string" && segments.length === 0) {
        return _db;
      }
      return segments.join("/");
    }),
    doc: vi.fn((_db: unknown, ...segments: string[]) => {
      if (typeof _db === "string" && segments.length === 0) {
        return docRef(_db);
      }
      return docRef(...segments);
    }),
    addDoc: vi.fn(async (_coll: string, data: Doc) => {
      const coll = _coll as string;
      const id = `gen-${Math.random().toString(36).slice(2, 9)}`;
      store[coll] ??= {};
      store[coll][id] = { ...(data || {}) };
      return { id };
    }),
    getDoc: vi.fn(async (ref: { __coll: string; __id: string }) => {
      const coll = ref.__coll;
      const id = ref.__id;
      const data = store[coll]?.[id];
      return {
        exists: () => data !== undefined,
        data: () => data as Doc,
      };
    }),
    updateDoc: vi.fn(async (ref: { __coll: string; __id: string }, data: Doc) => {
      const coll = ref.__coll;
      const id = ref.__id;
      store[coll] ??= {};
      const cur = store[coll][id] ?? {};
      const next: Record<string, unknown> = { ...cur };
      for (const [k, v] of Object.entries(data)) {
        const inc = v as { __increment__?: number };
        if (inc && typeof inc === "object" && "__increment__" in inc) {
          const prev = (cur as Record<string, unknown>)[k];
          next[k] = ((typeof prev === "number" ? prev : 0) + (inc.__increment__ as number));
        } else {
          next[k] = v;
        }
      }
      store[coll][id] = next;
    }),
    writeBatch: vi.fn(() => {
      const actions: Array<() => Promise<void>> = [];
      return {
        set: (_ref: { __coll: string; __id: string }, data: Doc) => {
          actions.push(async () => {
            const coll = _ref.__coll;
            const id = _ref.__id;
            store[coll] ??= {};
            store[coll][id] = { ...(data || {}) };
          });
          return undefined;
        },
        update: (_ref: { __coll: string; __id: string }, data: Doc) => {
          actions.push(async () => {
            const coll = _ref.__coll;
            const id = _ref.__id;
            store[coll] ??= {};
            const cur = store[coll][id] ?? {};
            const next: Record<string, unknown> = { ...cur };
            for (const [k, v] of Object.entries(data)) {
              const inc = v as { __increment__?: number };
              if (inc && typeof inc === "object" && "__increment__" in inc) {
                const prev = (cur as Record<string, unknown>)[k];
                next[k] = ((typeof prev === "number" ? prev : 0) + (inc.__increment__ as number));
              } else {
                next[k] = v;
              }
            }
            store[coll][id] = next;
          });
          return undefined;
        },
        commit: async () => {
          await Promise.all(actions.map((a) => a()));
        },
      };
    }),
    serverTimestamp: vi.fn(() => "2026-08-08T00:00:00.000Z"),
    increment: vi.fn((n: number) => ({ __increment__: n })),
  };
});

import { activosService } from "@/lib/services/activosService";
import { activosRepository } from "@/lib/repositories/ActivosRepository";

const PROY = "proyecto-test";
const PARTIDA_COLL = `proyectos/${PROY}/presupuesto_partidas`;
const USOS_COLL = `proyectos/${PROY}/activos_usos`;

describe("activosService.recordUsoEquipo", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    store[PARTIDA_COLL] = {};
    store[USOS_COLL] = {};
  });

  it("crea un uso y actualiza la partida con incrementos", async () => {
    // preparar partida existente
    store[PARTIDA_COLL]["part-1"] = { costoIncurridoEquipos: 0, costoIncurridoTotal: 0 };

    await activosService.recordUsoEquipo({
      orgId: "org-test",
      proyectoId: PROY,
      partidaId: "part-1",
      maquinariaId: "maq-1",
      horas: 3,
      precioHora: 15000,
      quien: "pepe"
    });
    // debe existir un uso en la colección de usos
    const usos = store[USOS_COLL];
    const usoIds = Object.keys(usos);
    expect(usoIds.length).toBeGreaterThan(0);
    const u = usos[usoIds[0]];
    expect(u.monto).toBe(3 * 15000);

    // partida debe haber sido incrementada
    const p = store[PARTIDA_COLL]["part-1"] as Record<string, unknown>;
    expect(p.costoIncurridoEquipos).toBe(3 * 15000);
    expect(p.costoIncurridoTotal).toBe(3 * 15000);

    expect(Object.values(store[USOS_COLL]).length).toBe(1);
    const uso = Object.values(store[USOS_COLL])[0] as Record<string, unknown>;
    expect(uso.imputado).toBe(true);
    expect(uso.errorMessage).toBeNull();
  });
});

describe("ActivosRepository.saveTraslado integration", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    store[PARTIDA_COLL] = {};
    store[USOS_COLL] = {};
    // mock ficha de maquinaria
    store["activos_maquinaria"] = { "maq-1": { precioHora: 12000 } };
  });

  it("al crear traslado con horas y partidaId debe imputar costo usando ficha de maquinaria", async () => {
    // crear partida
    store[PARTIDA_COLL]["part-2"] = { costoIncurridoEquipos: 0, costoIncurridoTotal: 0 };

    const trasladoInput = {
      maquinariaId: "maq-1",
      maquinariaLabel: "PAT-1",
      proyectoId: PROY,
      proyectoNombre: "Obra X",
      fechaTraslado: "2026-08-08",
      responsable: "pepe",
      estado: "En Faena",
      observaciones: "test",
      horas: 2,
      partidaId: "part-2",
    } as unknown as Parameters<typeof activosRepository.saveTraslado>[1];

    await activosRepository.saveTraslado("org-1", trasladoInput);

    // partida updated
    const p = store[PARTIDA_COLL]["part-2"] as Record<string, unknown>;
    expect(p.costoIncurridoEquipos).toBe(2 * 12000);
    expect(p.costoIncurridoTotal).toBe(2 * 12000);
  });
});
