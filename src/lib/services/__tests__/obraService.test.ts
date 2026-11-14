import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  registros: {} as Record<string, unknown>,
  cargarEstado: vi.fn(),
  guardarEstado: vi.fn(),
  batchSet: vi.fn(),
  batchUpdate: vi.fn(),
  batchCommit: vi.fn(),
}));

vi.mock("../estadoHerramientaService", () => ({
  estadoHerramientaService: { cargar: m.cargarEstado, guardar: m.guardarEstado },
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...segs: string[]) => ({ _path: segs.join("/") }),
  doc: (_db: unknown, ...segs: string[]) => ({ _path: segs.join("/"), id: segs[segs.length - 1] }),
  getDocs: async () => ({
    docs: Object.entries(m.registros).map(([id, d]) => ({ id, data: () => d })),
  }),
  writeBatch: () => ({ set: m.batchSet, update: m.batchUpdate, commit: m.batchCommit }),
  serverTimestamp: () => "TS",
}));

import { obraService, type EstadoParteDiario } from "../obraService";
import { ObraError, type ParteDiario } from "@/lib/domain/obra/tipos";

const parte = (fecha: string, over: Record<string, unknown> = {}) =>
  ({ fecha, actividades: [], dotacion: [], equipos: [], ...over }) as unknown as ParteDiario;

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(m.registros)) delete m.registros[k];
  m.cargarEstado.mockResolvedValue({ estado: null });
  m.guardarEstado.mockResolvedValue(undefined);
  m.batchCommit.mockResolvedValue(undefined);
});

describe("obraService.cargar / obtenerParte", () => {
  it("arma el mapa fecha → parte con los registros de la subcolección", async () => {
    m.registros["2026-11-02"] = parte("2026-11-02");
    m.registros["2026-11-03"] = parte("2026-11-03");
    const e = await obraService.cargar("p1");
    expect(Object.keys(e.partes).sort()).toEqual(["2026-11-02", "2026-11-03"]);
  });

  it("obtenerParte devuelve el de la fecha o null", async () => {
    m.registros["2026-11-02"] = parte("2026-11-02");
    expect(await obraService.obtenerParte("p1", "2026-11-02")).toMatchObject({ fecha: "2026-11-02" });
    expect(await obraService.obtenerParte("p1", "2026-11-09")).toBeNull();
  });
});

describe("obraService.crearParte", () => {
  it("crea el parte en la subcolección con la fecha como id y deja rastro de auditoría", async () => {
    const p = await obraService.crearParte("p1", "org1", "2026-11-02", "u1");
    expect(p).toMatchObject({ fecha: "2026-11-02", proyectoId: "p1", organizationId: "org1", creadoPor: "u1" });
    expect(m.batchSet).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "proyectos/p1/herramientas/parte-diario/registros/2026-11-02" }),
      expect.objectContaining({ fecha: "2026-11-02", _ts: "TS" }),
    );
    expect(m.guardarEstado).toHaveBeenCalledWith("p1", "parte-diario", {}, "Parte diario 2026-11-02 creado");
    expect(m.batchCommit).toHaveBeenCalled();
  });

  it("no permite dos partes para la misma fecha", async () => {
    m.registros["2026-11-02"] = parte("2026-11-02");
    await expect(obraService.crearParte("p1", "org1", "2026-11-02", "u1")).rejects.toMatchObject({
      code: "FECHA_DUPLICADA",
    });
    expect(m.batchCommit).not.toHaveBeenCalled();
  });
});

describe("obraService.actualizarParte", () => {
  it("exige una razón", async () => {
    await expect(obraService.actualizarParte("p1", "2026-11-02", {}, "   ")).rejects.toMatchObject({
      code: "RAZON_REQUERIDA",
    });
  });

  it("si no existe el parte lo dice con el código correcto (no 'fecha duplicada')", async () => {
    const err = await obraService.actualizarParte("p1", "2026-11-02", {}, "x").catch((e) => e);
    expect(err).toBeInstanceOf(ObraError);
    expect(err.code).toBe("PARTE_NO_ENCONTRADO");
    expect(err.message).toMatch(/No existe parte diario/);
    expect(m.batchCommit).not.toHaveBeenCalled();
  });

  it("aplica los cambios, conserva el resto y registra la razón", async () => {
    m.registros["2026-11-02"] = parte("2026-11-02", { incidentes: "ninguno", visitas: "ITO" });
    const r = await obraService.actualizarParte("p1", "2026-11-02", { incidentes: "caída de material" }, "corrección");
    expect(r).toMatchObject({ incidentes: "caída de material", visitas: "ITO", razon: "corrección" });
    expect(m.batchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "proyectos/p1/herramientas/parte-diario/registros/2026-11-02" }),
      expect.objectContaining({ incidentes: "caída de material", _ts: "TS" }),
    );
    expect(m.guardarEstado).toHaveBeenCalledWith("p1", "parte-diario", {}, "corrección");
  });
});

describe("helpers de consulta", () => {
  it("partesOrdenados: el más reciente primero", () => {
    const e: EstadoParteDiario = {
      partes: { a: parte("2026-11-02"), b: parte("2026-11-09"), c: parte("2026-11-05") },
    };
    expect(obraService.partesOrdenados(e).map((p) => p.fecha)).toEqual(["2026-11-09", "2026-11-05", "2026-11-02"]);
  });

  it("totalDotacion suma las personas", () => {
    expect(
      obraService.totalDotacion([{ cantidad: 3 }, { cantidad: 5 }, { cantidad: 1 }] as never),
    ).toBe(9);
    expect(obraService.totalDotacion([])).toBe(0);
  });

  it("avancePorActividad acumula por tarea del Gantt, o por descripción si no hay tarea", () => {
    const e: EstadoParteDiario = {
      partes: {
        a: parte("2026-11-02", {
          actividades: [
            { descripcion: "Excavación", unidad: "m3", cantidadEjecutada: 10, tareaGanttId: "g1" },
            { descripcion: "Aseo", unidad: "gl", cantidadEjecutada: 1 },
          ],
        }),
        b: parte("2026-11-03", {
          actividades: [
            { descripcion: "Excavación (cont.)", unidad: "m3", cantidadEjecutada: 15, tareaGanttId: "g1" },
            { descripcion: "Aseo", unidad: "gl", cantidadEjecutada: 2 },
          ],
        }),
      },
    };
    expect(obraService.avancePorActividad(e)).toEqual({
      g1: { descripcion: "Excavación", totalEjecutado: 25, unidad: "m3" },
      Aseo: { descripcion: "Aseo", totalEjecutado: 3, unidad: "gl" },
    });
  });
});
