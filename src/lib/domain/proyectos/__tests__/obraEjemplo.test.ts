import { describe, expect, it } from "vitest";
import {
  armarObraEjemplo,
  esIdObraEjemplo,
  esProyectoEjemplo,
  idObraEjemplo,
} from "@/lib/domain/proyectos/obraEjemplo";
import { calcularAvanceDelPeriodo, motivoBloqueoPorEdpAnterior } from "@/lib/domain/finanzas/crearEdp";
import { calcularMontosEdp } from "@/lib/domain/finanzas/calcularMontosEdp";
import { proyectoConsumeCupo } from "@/lib/domain/proyectos/cupoProyectos";
import { vistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import { proyectosParaReporte } from "@/lib/domain/reportes/resumenProyectos";
import type { Partida } from "@/types/core";

const DATOS = { organizationId: "org_abc", uid: "u1", hoy: "2026-12-30", ahora: "2026-12-30T15:00:00.000Z" };

describe("identidad de la obra de ejemplo", () => {
  it("id determinístico por organización", () => {
    expect(idObraEjemplo("org_abc")).toBe("obra_ejemplo_org_abc");
    expect(esIdObraEjemplo("obra_ejemplo_org_abc")).toBe(true);
    expect(esIdObraEjemplo("abc123")).toBe(false);
    expect(esIdObraEjemplo(undefined)).toBe(false);
  });

  it("la marca sola no basta: una obra real marcada como ejemplo sigue siendo real", () => {
    expect(esProyectoEjemplo({ id: "realXYZ", organizationId: "org_abc", esEjemplo: true })).toBe(false);
    expect(esProyectoEjemplo({ id: "obra_ejemplo_org_otra", organizationId: "org_abc", esEjemplo: true })).toBe(false);
    expect(esProyectoEjemplo({ id: "obra_ejemplo_org_abc", organizationId: "org_abc" })).toBe(false);
    expect(esProyectoEjemplo({ id: "obra_ejemplo_org_abc", organizationId: "org_abc", esEjemplo: true })).toBe(true);
  });
});

describe("armarObraEjemplo", () => {
  const obra = armarObraEjemplo(DATOS);

  it("proyecto marcado, de la organización y en ejecución", () => {
    expect(obra.id).toBe("obra_ejemplo_org_abc");
    expect(obra.proyecto).toMatchObject({ esEjemplo: true, organizationId: "org_abc", estado: "ACTIVO", moneda: "CLP" });
    expect(String(obra.proyecto.nombre)).toMatch(/^Ejemplo/);
    expect(esProyectoEjemplo({ id: obra.id, ...obra.proyecto })).toBe(true);
    expect(obra.proyecto.fechaInicio).toBe("2026-10-31");
  });

  it("cada documento lleva la marca y la organización", () => {
    for (const p of obra.partidas) expect(p).toMatchObject({ esEjemplo: true, organizationId: "org_abc", proyectoId: obra.id });
    expect(obra.edp).toMatchObject({ esEjemplo: true, organizationId: "org_abc", projectId: obra.id });
  });

  it("es determinístico para los mismos datos", () => {
    expect(armarObraEjemplo(DATOS)).toEqual(obra);
  });

  it("EDP N° 1 aprobado, con montos cuadrados por calcularMontosEdp", () => {
    const e = obra.edp;
    expect(e.numeroEdp).toBe(1);
    expect(e.flujoEstado).toBe("aprobado_mandante");
    expect(e.facturado).toBe(false);
    expect(e.lineas?.length ?? 0).toBeGreaterThan(0);
    const montos = calcularMontosEdp(e.montoNetoCobrado, e.porcentajeRetencionGarantia, true);
    expect(e.montoIvaCobrado).toBe(montos.iva);
    expect(e.montoTotalCobrado).toBe(montos.total);
    expect(e.montoLiquidoAPagar).toBe(montos.liquido);
    expect(e.fechaCorte).toBe("2026-12-10");
    // Aprobado: no bloquea un EDP N° 2.
    expect(motivoBloqueoPorEdpAnterior(e)).toBeNull();
    expect(obra.contadorEdp).toEqual({ ultimo: 1 });
  });

  it("lo cobrado en el EDP N° 1 queda sellado y el avance posterior queda por cobrar", () => {
    const facturadoPorPartida = new Map((obra.edp.lineas ?? []).map((l) => [l.partidaId, l.cantidadAcumulada]));
    for (const p of obra.partidas) {
      expect(p.cantidadFacturada ?? 0).toBe(facturadoPorPartida.get(p.id) ?? 0);
      expect(p.cantidadEjecutada ?? 0).toBeGreaterThanOrEqual(p.cantidadFacturada ?? 0);
      expect(p.cantidadEjecutada ?? 0).toBeLessThanOrEqual(p.cantidad);
    }
    const siguiente = calcularAvanceDelPeriodo(obra.partidas as Partida[]);
    expect(siguiente.lineas.map((l) => l.codigoPartida)).toEqual(["3.1", "3.2", "5.1", "5.2"]);
    expect(siguiente.excesos).toEqual([]);
  });

  it("presupuesto y avance coherentes con las partidas", () => {
    const cd = obra.partidas.reduce((s, p) => s + p.cantidad * p.precioUnitario, 0);
    expect(obra.proyecto.costoDirectoEstimado).toBe(cd);
    expect(Number(obra.proyecto.presupuestoVenta)).toBeGreaterThan(cd);
    const avance = Number(obra.proyecto.avance);
    expect(avance).toBeGreaterThan(0);
    expect(avance).toBeLessThan(100);
  });
});

describe("la obra de ejemplo no se mezcla con lo real", () => {
  const obra = armarObraEjemplo(DATOS);
  const docEjemplo = { id: obra.id, ...obra.proyecto };

  it("no consume cupo del plan", () => {
    expect(proyectoConsumeCupo(docEjemplo)).toBe(false);
    expect(proyectoConsumeCupo({ id: "real1", organizationId: "org_abc", estado: "ACTIVO" })).toBe(true);
    // Una obra real con la marca puesta a mano sigue ocupando cupo.
    expect(proyectoConsumeCupo({ id: "real2", organizationId: "org_abc", estado: "ACTIVO", esEjemplo: true })).toBe(true);
  });

  it("la vista la marca y los reportes la dejan fuera", () => {
    expect(vistaProyecto(docEjemplo).esEjemplo).toBe(true);
    expect(vistaProyecto({ id: "real1", organizationId: "org_abc", estado: "ACTIVO" }).esEjemplo).toBe(false);
    const reporte = proyectosParaReporte([docEjemplo, { id: "real1", organizationId: "org_abc", nombre: "Obra real", estado: "ACTIVO" }]);
    expect(reporte.map((p) => p.id)).toEqual(["real1"]);
  });
});
