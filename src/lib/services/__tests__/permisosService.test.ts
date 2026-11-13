import { describe, it, expect, vi, beforeEach } from "vitest";

const cargar = vi.fn();
const guardar = vi.fn();
vi.mock("../estadoHerramientaService", () => ({
  estadoHerramientaService: { cargar: (...a: unknown[]) => cargar(...a), guardar: (...a: unknown[]) => guardar(...a) },
}));

import { permisosService } from "../permisosService";
import { defaultExpedienteDOM } from "@/lib/domain/permisos/defaults";
import type { ExpedienteDOM } from "@/lib/domain/permisos/tipos";

const expediente = (over: Partial<ExpedienteDOM> = {}): ExpedienteDOM => ({
  ...defaultExpedienteDOM("p1", "org1", "PERMISO_EDIFICACION", "u1"),
  municipalidad: "Providencia",
  ...over,
});
const existente = (e: ExpedienteDOM) => cargar.mockResolvedValue({ estado: { data: e } });

beforeEach(() => {
  vi.clearAllMocks();
  guardar.mockResolvedValue(undefined);
  cargar.mockResolvedValue({ estado: null });
});

describe("permisosService", () => {
  it("cargar devuelve null si no hay expediente", async () => {
    expect(await permisosService.cargar("p1")).toBeNull();
  });

  describe("crear", () => {
    it("exige la municipalidad", async () => {
      await expect(permisosService.crear("p1", "org1", "PERMISO_EDIFICACION", "  ", "u1")).rejects.toMatchObject({ code: "MUNICIPALIDAD_REQUERIDA" });
      expect(guardar).not.toHaveBeenCalled();
    });

    it("guarda el expediente en preparación", async () => {
      const e = await permisosService.crear("p1", "org1", "PERMISO_EDIFICACION", "Providencia", "u1");
      expect(e).toMatchObject({ estado: "EN_PREPARACION", municipalidad: "Providencia", organizationId: "org1" });
      expect(guardar).toHaveBeenCalledWith("p1", "expediente-dom", e, "Expediente DOM creado");
    });
  });

  describe("transicionarEstado", () => {
    it("exige una razón", async () => {
      await expect(permisosService.transicionarEstado("p1", "INGRESADO", " ")).rejects.toMatchObject({ code: "RAZON_REQUERIDA" });
    });

    it("falla si el proyecto no tiene expediente", async () => {
      await expect(permisosService.transicionarEstado("p1", "INGRESADO", "x", "2026-06-01")).rejects.toThrow(/No existe expediente/);
    });

    it("al ingresar exige la fecha y calcula el vencimiento legal", async () => {
      existente(expediente());
      await expect(permisosService.transicionarEstado("p1", "INGRESADO", "Ingreso a DOM")).rejects.toMatchObject({ code: "FECHA_REQUERIDA" });
      expect(guardar).not.toHaveBeenCalled();

      const r = await permisosService.transicionarEstado("p1", "INGRESADO", "Ingreso a DOM", "2026-06-01");
      expect(r.estado).toBe("INGRESADO");
      expect(r.fechaIngreso).toBe("2026-06-01");
      expect(r.fechaVencimientoLegal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.fechaVencimientoLegal! > "2026-06-01").toBe(true);
      expect(guardar).toHaveBeenCalledTimes(1);
    });

    it("rechaza transiciones que la máquina de estados no permite", async () => {
      existente(expediente({ estado: "EN_PREPARACION" }));
      await expect(permisosService.transicionarEstado("p1", "APROBADO", "salto")).rejects.toMatchObject({ code: "TRANSICION_INVALIDA" });
    });

    it("un expediente terminal no transiciona", async () => {
      existente(expediente({ estado: "APROBADO" }));
      await expect(permisosService.transicionarEstado("p1", "EN_REVISION", "reabrir")).rejects.toMatchObject({ code: "ESTADO_TERMINAL" });
      expect(guardar).not.toHaveBeenCalled();
    });
  });

  describe("actualizarDocumento", () => {
    it("solo cambia el documento indicado", async () => {
      const e = expediente();
      existente(e);
      const objetivo = e.documentos[0].id;
      const r = await permisosService.actualizarDocumento("p1", objetivo, { observacion: "Falta firma" }, "Revisión");
      expect(r.documentos[0].observacion).toBe("Falta firma");
      expect(r.documentos.slice(1)).toEqual(e.documentos.slice(1));
    });

    it("falla si no hay expediente", async () => {
      await expect(permisosService.actualizarDocumento("p1", "d", {}, "x")).rejects.toThrow(/No existe expediente/);
    });
  });

  describe("agregarObservacion", () => {
    it("numera correlativamente y deja el expediente observado", async () => {
      existente(expediente({ estado: "EN_REVISION" }));
      const r = await permisosService.agregarObservacion("p1", "Falta memoria de cálculo", ["d1"], "OGUC 5.1.6");
      expect(r.estado).toBe("OBSERVADO");
      expect(r.observaciones).toHaveLength(1);
      expect(r.observaciones[0]).toMatchObject({ numero: 1, cerrada: false, respondidaEn: null, normaCitada: "OGUC 5.1.6" });
      existente(r);
      const r2 = await permisosService.agregarObservacion("p1", "Otra", []);
      expect(r2.observaciones.map((o) => o.numero)).toEqual([1, 2]);
    });

    it.each(["APROBADO", "RECHAZADO", "DESISTIDO"] as const)("no reabre un expediente %s", async (estado) => {
      existente(expediente({ estado }));
      await expect(permisosService.agregarObservacion("p1", "x", [])).rejects.toMatchObject({ code: "ESTADO_TERMINAL" });
      expect(guardar).not.toHaveBeenCalled();
    });
  });

  it("las consultas no tienen efectos secundarios", () => {
    const e = expediente();
    expect(permisosService.completitud(e)).toBeGreaterThanOrEqual(0);
    expect(typeof permisosService.listoParaIngresar(e)).toBe("boolean");
    expect(permisosService.tieneObservacionesAbiertas(e)).toBe(false);
    expect(guardar).not.toHaveBeenCalled();
  });
});
