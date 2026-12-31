import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  lecturasPartidas: [] as string[],
  sets: [] as { ruta: string; data: Record<string, unknown>; opciones?: unknown }[],
  falloSet: false,
}));

vi.mock("@/lib/firebaseAdmin", () => {
  const ref = (ruta: string) => ({
    id: ruta.split("/").pop()!,
    path: ruta,
    get: async () => ({
      exists: h.docs.has(ruta),
      id: ruta.split("/").pop()!,
      data: () => h.docs.get(ruta),
    }),
    set: async (data: Record<string, unknown>, opciones?: unknown) => {
      if (h.falloSet) throw new Error("sin cuota");
      h.sets.push({ ruta, data, opciones });
    },
  });
  return {
    adminDb: () => ({
      collection: (col: string) => ({
        doc: (id: string) => ref(`${col}/${id}`),
        select: () => ({
          get: async () => {
            h.lecturasPartidas.push(col);
            const prefijo = `${col}/`;
            return {
              docs: [...h.docs.entries()]
                .filter(([k]) => k.startsWith(prefijo) && !k.slice(prefijo.length).includes("/"))
                .map(([, d]) => ({ data: () => d })),
            };
          },
        }),
      }),
      getAll: async (...refs: { path: string; get: () => Promise<unknown> }[]) =>
        Promise.all(refs.map((r) => r.get())),
    }),
  };
});

import {
  MAX_OBRAS_AVANCE,
  TTL_AVANCE_MS,
  avancesDeOrganizacion,
  normalizarIds,
} from "../avanceObrasServidor";

const AHORA = 1_800_000_000_000;
const partida = (subtotal: number, avancePct: number): Doc => ({ subtotal, avancePct });

beforeEach(() => {
  h.docs = new Map();
  h.lecturasPartidas = [];
  h.sets = [];
  h.falloSet = false;
  h.docs.set("proyectos/p1", { organizationId: "org-a" });
  h.docs.set("proyectos/p1/presupuesto_partidas/a", partida(100, 50));
  h.docs.set("proyectos/p1/presupuesto_partidas/b", partida(300, 100));
  h.docs.set("proyectos/pSin", { organizationId: "org-a" });
  h.docs.set("proyectos/pAjeno", { organizationId: "org-b" });
  h.docs.set("proyectos/pAjeno/presupuesto_partidas/x", partida(100, 100));
});

describe("avance de obras en el servidor", () => {
  it("calcula solo las obras de la organización del token y guarda el resumen", async () => {
    const r = await avancesDeOrganizacion("org-a", ["p1", "pAjeno", "pSin", "noExiste"], AHORA);
    // (100×0,5 + 300×1) / 400 = 87,5 %
    expect(r).toEqual({ p1: 87.5 });
    expect(h.lecturasPartidas).not.toContain("proyectos/pAjeno/presupuesto_partidas");
    expect(h.sets).toHaveLength(1);
    expect(h.sets[0].ruta).toBe("resumen_avance/org-a");
    expect(h.sets[0].opciones).toEqual({ merge: true });
    expect(h.sets[0].data).toEqual({
      organizationId: "org-a",
      obras: {
        p1: { avance: 87.5, calculadoEn: AHORA },
        pSin: { avance: null, calculadoEn: AHORA },
      },
    });
  });

  it("dentro del plazo reutiliza el resumen y no lee partidas", async () => {
    h.docs.set("resumen_avance/org-a", {
      obras: {
        p1: { avance: 40, calculadoEn: AHORA - 60_000 },
        pSin: { avance: null, calculadoEn: AHORA - 60_000 },
      },
    });
    const r = await avancesDeOrganizacion("org-a", ["p1", "pSin"], AHORA);
    expect(r).toEqual({ p1: 40 });
    expect(h.lecturasPartidas).toEqual([]);
    expect(h.sets).toEqual([]);
  });

  it("pasado el plazo vuelve a calcular", async () => {
    h.docs.set("resumen_avance/org-a", {
      obras: { p1: { avance: 40, calculadoEn: AHORA - TTL_AVANCE_MS - 1 } },
    });
    const r = await avancesDeOrganizacion("org-a", ["p1"], AHORA);
    expect(r).toEqual({ p1: 87.5 });
    expect(h.lecturasPartidas).toEqual(["proyectos/p1/presupuesto_partidas"]);
  });

  it("el resumen de otra organización no sirve para esta", async () => {
    h.docs.set("resumen_avance/org-b", {
      obras: { pAjeno: { avance: 100, calculadoEn: AHORA } },
    });
    const r = await avancesDeOrganizacion("org-a", ["pAjeno"], AHORA);
    expect(r).toEqual({});
    expect(h.sets).toEqual([]);
  });

  it("si no se puede guardar el resumen, igual devuelve el avance", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    h.falloSet = true;
    const r = await avancesDeOrganizacion("org-a", ["p1"], AHORA);
    expect(r.p1).toBe(87.5);
    expect(console.warn).toHaveBeenCalled();
  });

  it("sin organización o sin ids no consulta nada", async () => {
    expect(await avancesDeOrganizacion("", ["p1"], AHORA)).toEqual({});
    expect(await avancesDeOrganizacion("org-a", "p1", AHORA)).toEqual({});
    expect(h.lecturasPartidas).toEqual([]);
  });

  it("normalizarIds deja ids válidos, sin repetidos y con tope", () => {
    expect(normalizarIds(["a", "a", "b/c", "", 3, "ok_1-2"])).toEqual(["a", "ok_1-2"]);
    const muchos = Array.from({ length: 40 }, (_, i) => `p${i}`);
    expect(normalizarIds(muchos)).toHaveLength(MAX_OBRAS_AVANCE);
    expect(normalizarIds(null)).toEqual([]);
  });
});
