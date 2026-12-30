// @vitest-environment jsdom
/**
 * Regresión (QA reglas vs cliente, dic-2026, hallazgo M6): importar un
 * presupuesto cuando el proyecto YA tenía partidas se caía con «Invalid document
 * reference», porque el snapshot previo se armaba con
 * `doc(db, "proyectos/{id}/presupuesto_snapshots")` (3 segmentos: una colección,
 * no un documento). La primera importación (sin partidas) funcionaba.
 *
 * El mock de `doc` valida los segmentos igual que el SDK real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  existentes: [] as Array<Record<string, unknown> & { id: string }>,
  sets: [] as Array<{ ruta: string; data: Record<string, unknown> }>,
  contador: 0,
}));

vi.mock("@/lib/firebase", () => ({ db: { _esDb: true } }));
vi.mock("papaparse", () => ({
  default: {
    parse: (_f: unknown, opts: { complete: (r: unknown) => void }) =>
      opts.complete({
        data: [
          { Codigo: "1.1", Descripcion: "Radier", Unidad: "m2", Cantidad: "10", Precio: "5000" },
          { Codigo: "1.2", Descripcion: "Moldaje", Unidad: "m2", Cantidad: "4", Precio: "3000" },
        ],
        meta: { fields: ["Codigo", "Descripcion", "Unidad", "Cantidad", "Precio"] },
      }),
  },
}));
vi.mock("firebase/firestore", () => {
  const colRef = (ruta: string) => ({ _tipo: "col", ruta });
  return {
    // Como el SDK real: doc(db, ruta) exige nº PAR de segmentos; doc(coleccion) genera id.
    doc: (base: { _tipo?: string; ruta?: string }, ruta?: string) => {
      if (base && base._tipo === "col") {
        return { _tipo: "doc", ruta: `${base.ruta}/auto${++h.contador}`, id: `auto${h.contador}` };
      }
      if (base && base._tipo === "doc" && ruta) {
        return { _tipo: "doc", ruta: `${base.ruta}/${ruta}`, id: ruta };
      }
      const segmentos = String(ruta).split("/").filter(Boolean);
      if (segmentos.length % 2 !== 0) {
        throw new Error(
          `Invalid document reference. Document references must have an even number of segments, but ${ruta} has ${segmentos.length}.`,
        );
      }
      return { _tipo: "doc", ruta, id: segmentos[segmentos.length - 1] };
    },
    collection: (_db: unknown, ruta: string) => colRef(ruta),
    getDocs: async () => ({ docs: h.existentes.map((e) => ({ id: e.id, data: () => e })) }),
    serverTimestamp: () => "TS",
    writeBatch: () => ({
      set: (ref: { ruta: string }, data: Record<string, unknown>) => h.sets.push({ ruta: ref.ruta, data }),
      update: vi.fn(),
      delete: vi.fn(),
      commit: async () => undefined,
    }),
  };
});

import { useImportadorPresupuesto } from "../useImportadorPresupuesto";

type Api = ReturnType<typeof useImportadorPresupuesto>;

async function montar(): Promise<{ api: () => Api }> {
  let actual!: Api;
  function Probe() {
    actual = useImportadorPresupuesto("p1");
    return null;
  }
  const el = document.createElement("div");
  await act(async () => {
    createRoot(el).render(createElement(Probe));
  });
  // El hook lee los bytes del archivo (para detectar la codificación del CSV);
  // el contenido da igual porque papaparse está simulado arriba.
  const archivo = {
    name: "ppto.csv",
    size: 1,
    arrayBuffer: async () => new TextEncoder().encode("x").buffer,
  } as unknown as File;
  await act(async () => {
    await actual.handleFileUpload(archivo);
  });
  return { api: () => actual };
}

beforeEach(() => {
  h.existentes = [];
  h.sets = [];
  h.contador = 0;
});

describe("useImportadorPresupuesto — snapshot previo a importar", () => {
  it("con partidas existentes: guarda el snapshot en un documento válido bajo presupuesto_snapshots (no se cae)", async () => {
    h.existentes = [
      { id: "x1", codigo: "1.1", descripcion: "Radier", unidad: "m2", cantidad: 8, precioUnitario: 5000, subtotal: 40000 },
    ];
    const { api } = await montar();
    await act(async () => {
      await api().procesarImportacionFirebase(false);
    });
    const snap = h.sets.find((s) => s.ruta.startsWith("proyectos/p1/presupuesto_snapshots/"));
    expect(snap).toBeTruthy();
    expect(snap!.ruta.split("/")).toHaveLength(4); // proyectos/p1/presupuesto_snapshots/{id}
    expect(snap!.data).toMatchObject({ proyectoId: "p1", totalPartidas: 1, motivo: "Antes de importar presupuesto" });
    expect(snap!.data.partidas).toEqual(h.existentes.map((e) => expect.objectContaining({ id: e.id })));
  });

  it("primera importación (sin partidas): no hay snapshot y crea las partidas", async () => {
    const { api } = await montar();
    await act(async () => {
      await api().procesarImportacionFirebase(false);
    });
    expect(h.sets.some((s) => s.ruta.includes("presupuesto_snapshots"))).toBe(false);
    expect(h.sets.filter((s) => s.ruta.startsWith("proyectos/p1/presupuesto_partidas/"))).toHaveLength(2);
  });

  it("al subir el archivo propone el mapeo de columnas y deja la vista previa", async () => {
    const { api } = await montar();
    expect(api().rawHeaders).toEqual(["Codigo", "Descripcion", "Unidad", "Cantidad", "Precio"]);
    expect(api().mapeo).toEqual({
      codigo: "Codigo",
      descripcion: "Descripcion",
      unidad: "Unidad",
      cantidad: "Cantidad",
      precioUnitario: "Precio",
    });
    expect(api().rawPreview).toHaveLength(2);
  });
});
