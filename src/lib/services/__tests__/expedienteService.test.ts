import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ cargar: vi.fn(), guardar: vi.fn() }));
vi.mock("../estadoHerramientaService", () => ({
  estadoHerramientaService: { cargar: m.cargar, guardar: m.guardar },
}));

import { expedienteService } from "../expedienteService";
import { PermisosError } from "@/lib/domain/permisos/tipos";
import { defaultExpedienteDOM } from "@/lib/domain/permisos/defaults";
import { calcularFechaVencimiento } from "@/lib/domain/permisos/plazos";

const existente = (over: Record<string, unknown> = {}) => ({ ...defaultExpedienteDOM("p1", "org1", "PERMISO_EDIFICACION", "u0"), ...over });

beforeEach(() => {
  vi.clearAllMocks();
  m.cargar.mockResolvedValue({ estado: null });
  m.guardar.mockResolvedValue(undefined);
});

describe("cargar", () => {
  it("devuelve el expediente guardado o null", async () => {
    expect(await expedienteService.cargar("p1")).toBeNull();
    m.cargar.mockResolvedValue({ estado: { data: existente() } });
    expect((await expedienteService.cargar("p1"))?.proyectoId).toBe("p1");
    expect(m.cargar).toHaveBeenCalledWith("p1", "expediente-dom");
  });
});

describe("inicializar", () => {
  it("crea el expediente en preparación con los documentos requeridos pendientes y lo persiste con razón", async () => {
    const e = await expedienteService.inicializar("p1", "org1", "PERMISO_EDIFICACION", "u1");
    expect(e).toMatchObject({ proyectoId: "p1", organizationId: "org1", estado: "EN_PREPARACION", version: 1, creadoPor: "u1" });
    expect(e.documentos.length).toBeGreaterThan(0);
    expect(e.documentos.every((d) => d.estado === "PENDIENTE")).toBe(true);
    expect(m.guardar).toHaveBeenCalledWith("p1", "expediente-dom", e, "Expediente inicializado");
  });

  it("no pisa un expediente que ya existe", async () => {
    m.cargar.mockResolvedValue({ estado: { data: existente() } });
    const err = await expedienteService.inicializar("p1", "org1", "PERMISO_EDIFICACION", "u1").catch((e) => e);
    expect(err).toBeInstanceOf(PermisosError);
    expect(err.code).toBe("TRANSICION_INVALIDA");
    expect(m.guardar).not.toHaveBeenCalled();
  });
});

describe("ingresarADOM", () => {
  beforeEach(() => {
    m.cargar.mockResolvedValue({ estado: { data: existente() } });
  });

  it("sin expediente no hay nada que ingresar", async () => {
    m.cargar.mockResolvedValue({ estado: null });
    await expect(expedienteService.ingresarADOM("p1", "2026-11-02", "Santiago", null, "u1")).rejects.toThrow("Expediente no encontrado");
  });

  it("ingresa, fija el vencimiento legal con la misma regla de plazos y sube la versión", async () => {
    const r = await expedienteService.ingresarADOM("p1", "2026-11-02", "Santiago", "EXP-123", "u1");
    expect(r).toMatchObject({
      estado: "INGRESADO",
      fechaIngreso: "2026-11-02",
      municipalidad: "Santiago",
      numeroExpediente: "EXP-123",
      actualizadoPor: "u1",
      razon: "Ingreso a DOM registrado",
      version: 2,
    });
    expect(r.fechaVencimientoLegal).toBe(calcularFechaVencimiento("2026-11-02", "PERMISO_EDIFICACION"));
    expect(r.fechaVencimientoLegal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(m.guardar).toHaveBeenCalledWith("p1", "expediente-dom", r, "Ingreso a DOM");
  });

  it("no se puede ingresar dos veces ni después de aprobado", async () => {
    for (const estado of ["INGRESADO", "EN_REVISION", "APROBADO"]) {
      m.cargar.mockResolvedValue({ estado: { data: existente({ estado }) } });
      const err = await expedienteService.ingresarADOM("p1", "2026-11-02", "Santiago", null, "u1").catch((e) => e);
      expect(err.code).toBe("TRANSICION_INVALIDA");
    }
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("exige la municipalidad", async () => {
    const err = await expedienteService.ingresarADOM("p1", "2026-11-02", "", null, "u1").catch((e) => e);
    expect(err.code).toBe("MUNICIPALIDAD_REQUERIDA");
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("exige una fecha de ingreso válida (si no, el vencimiento saldría como NaN)", async () => {
    const err = await expedienteService.ingresarADOM("p1", "", "Santiago", null, "u1").catch((e) => e);
    expect(err).toBeInstanceOf(PermisosError);
    expect(err.code).toBe("FECHA_REQUERIDA");
    expect(m.guardar).not.toHaveBeenCalled();
    for (const mala of ["mañana", "2026-02-30"]) {
      const err2 = await expedienteService.ingresarADOM("p1", mala, "Santiago", null, "u1").catch((e) => e);
      expect(err2.code).toBe("FECHA_REQUERIDA");
    }
  });
});

describe("actualizarDocumentos", () => {
  it("reemplaza los documentos, deja la razón y sube la versión", async () => {
    m.cargar.mockResolvedValue({ estado: { data: existente({ version: 4 }) } });
    const docs = [{ id: "doc-1", nombre: "Planos", estado: "ENTREGADO", generadoPorHerramienta: null, actualizadoEn: "x" }] as never;
    const r = await expedienteService.actualizarDocumentos("p1", docs, "u2", "Se entregaron los planos");
    expect(r).toMatchObject({ documentos: docs, version: 5, actualizadoPor: "u2", razon: "Se entregaron los planos" });
    expect(m.guardar).toHaveBeenCalledWith("p1", "expediente-dom", r, "Se entregaron los planos");
  });

  it("sin expediente falla", async () => {
    await expect(expedienteService.actualizarDocumentos("p1", [], "u", "x")).rejects.toThrow("Expediente no encontrado");
  });
});
