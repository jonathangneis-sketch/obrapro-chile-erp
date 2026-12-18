import { describe, it, expect, vi, beforeEach } from "vitest";

const datos = vi.hoisted(() => ({
  raiz: [] as { id: string; estado: string }[],
  proyectos: [] as { id: string }[],
  porProyecto: {} as Record<string, { id: string; estado: string }[] | "error">,
  raizFalla: false,
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...partes: string[]) => ({ ruta: partes.join("/") }),
  collectionGroup: vi.fn(),
  query: (c: { ruta: string }) => c,
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  getDocs: async (c: { ruta: string }) => {
    const mk = (xs: { id: string }[]) => ({
      docs: xs.map((x) => ({ id: x.id, data: () => { const { id: _omit, ...resto } = x; void _omit; return resto; } })),
    });
    if (c.ruta === "no_conformidades") {
      if (datos.raizFalla) throw new Error("permiso");
      return mk(datos.raiz);
    }
    if (c.ruta === "proyectos") return mk(datos.proyectos);
    const m = c.ruta.match(/^proyectos\/(.+)\/no_conformidades$/);
    const v = m ? datos.porProyecto[m[1]] : undefined;
    if (v === "error") throw new Error("permiso");
    return mk(v ?? []);
  },
}));

import { DashboardRepository } from "../DashboardRepository";

beforeEach(() => {
  datos.raiz = [];
  datos.proyectos = [];
  datos.porProyecto = {};
  datos.raizFalla = false;
});

describe("leerNoConformidades", () => {
  it("une raíz y proyectos y el doc del proyecto gana ante el mismo id", async () => {
    datos.raiz = [
      { id: "a", estado: "Abierta" },
      { id: "b", estado: "Abierta" },
    ];
    datos.proyectos = [{ id: "p1" }, { id: "p2" }];
    datos.porProyecto = {
      p1: [{ id: "b", estado: "Cerrada" }],
      p2: [{ id: "c", estado: "En revisión" }],
    };
    const r = await DashboardRepository.leerNoConformidades<{ estado: string }>("org");
    expect(r.fuentesConError).toEqual([]);
    expect(r.items.map((x) => x.id).sort()).toEqual(["a", "b", "c"]);
    expect(r.items.find((x) => x.id === "b")?.estado).toBe("Cerrada");
  });

  it("informa la fuente que falla sin lanzar y conserva lo leído", async () => {
    datos.raizFalla = true;
    datos.proyectos = [{ id: "p1" }, { id: "p2" }];
    datos.porProyecto = { p1: [{ id: "x", estado: "Abierta" }], p2: "error" };
    const r = await DashboardRepository.leerNoConformidades("org");
    expect(r.fuentesConError.sort()).toEqual(["proyectos", "raiz"]);
    expect(r.items.map((x) => x.id)).toEqual(["x"]);
  });
});

describe("leerNoConformidadesDeObra", () => {
  it("lee solo la obra pedida: sus NC nuevas y las antiguas de la raíz que son suyas", async () => {
    datos.raiz = [
      { id: "vieja", estado: "Abierta", proyectoId: "p1" } as never,
      { id: "otra", estado: "Abierta", proyectoId: "p2" } as never,
    ];
    datos.porProyecto = { p1: [{ id: "nueva", estado: "En revisión" }], p2: [{ id: "ajena", estado: "Abierta" }] };
    const r = await DashboardRepository.leerNoConformidadesDeObra<{ proyectoId?: string; estado?: string }>("org", "p1");
    expect(r.fuentesConError).toEqual([]);
    expect(r.items.map((x) => x.id).sort()).toEqual(["nueva", "vieja"]);
  });

  it("si una fuente falla lo informa y conserva la otra", async () => {
    datos.raizFalla = true;
    datos.porProyecto = { p1: [{ id: "nueva", estado: "Abierta" }] };
    const r = await DashboardRepository.leerNoConformidadesDeObra("org", "p1");
    expect(r.fuentesConError).toEqual(["raiz"]);
    expect(r.items.map((x) => x.id)).toEqual(["nueva"]);
  });
});
