/**
 * Tests — Cotizaciones previsionales efectivamente pagadas (certificado
 * DS49/DS01 y comprobante por obra), a partir de liquidaciones REALES.
 */
import { describe, it, expect } from "vitest";
import {
  filtrarLiquidacionesPagadas,
  resumenCotizacionesTrabajador,
  resumenCotizacionesPorObra,
  periodosEnRango,
} from "../cotizacionesPagadas";
import type { LiquidacionSueldo } from "../remuneracionesTypes";

function liq(overrides: Partial<LiquidacionSueldo> = {}): LiquidacionSueldo {
  return {
    id: "liq-1",
    trabajadorId: "t-1",
    trabajadorNombre: "Juan Pérez",
    trabajadorRut: "11.111.111-1",
    tipoContrato: "indefinido",
    periodo: "2026-06",
    sueldoBase: 700_000,
    horasExtrasMonto: 0,
    gratificacionLegal: 50_000,
    totalImponible: 750_000,
    asignacionMovilizacion: 0,
    asignacionColacion: 0,
    totalNoImponible: 0,
    totalHaberes: 750_000,
    descuentoAFP: { porcentaje: 11.44, monto: 85_800, institucion: "Capital" },
    descuentoSalud: { porcentaje: 7, monto: 52_500, institucion: "Fonasa" },
    descuentoSeguroCesantia: 4_500,
    totalDescuentos: 142_800,
    alcanceLiquido: 607_200,
    estado: "emitida",
    organizationId: "org-1",
    generadaEn: "2026-07-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("filtrarLiquidacionesPagadas", () => {
  it("excluye liquidaciones en borrador — no son un pago real todavía", () => {
    const liquidaciones = [liq({ periodo: "2026-06", estado: "borrador" }), liq({ periodo: "2026-07", estado: "emitida" })];
    const r = filtrarLiquidacionesPagadas(liquidaciones, "2026-01", "2026-12");
    expect(r).toHaveLength(1);
    expect(r[0].periodo).toBe("2026-07");
  });

  it("respeta el rango de periodo inclusive en ambos extremos", () => {
    const liquidaciones = [
      liq({ periodo: "2026-01" }),
      liq({ periodo: "2026-06" }),
      liq({ periodo: "2026-12" }),
      liq({ periodo: "2027-01" }),
    ];
    const r = filtrarLiquidacionesPagadas(liquidaciones, "2026-01", "2026-12");
    expect(r.map((l) => l.periodo)).toEqual(["2026-01", "2026-06", "2026-12"]);
  });

  it("incluye liquidaciones 'pagada', no solo 'emitida'", () => {
    const liquidaciones = [liq({ periodo: "2026-05", estado: "pagada" })];
    expect(filtrarLiquidacionesPagadas(liquidaciones, "2026-01", "2026-12")).toHaveLength(1);
  });
});

describe("resumenCotizacionesTrabajador", () => {
  it("arma una fila por periodo con los montos AFP/Salud/AFC realmente descontados", () => {
    const liquidaciones = [
      liq({ periodo: "2026-05", descuentoAFP: { porcentaje: 11.44, monto: 80_000, institucion: "Capital" } }),
      liq({ periodo: "2026-06", descuentoAFP: { porcentaje: 11.44, monto: 85_800, institucion: "Capital" } }),
    ];
    const r = resumenCotizacionesTrabajador(liquidaciones, "2026-01", "2026-12");
    expect(r.cantidadPeriodos).toBe(2);
    expect(r.filas.map((f) => f.periodo)).toEqual(["2026-05", "2026-06"]); // orden ascendente
    expect(r.filas[1].afpMonto).toBe(85_800);
    expect(r.filas[1].totalPeriodo).toBe(85_800 + 52_500 + 4_500);
  });

  it("suma los totales del rango completo", () => {
    const liquidaciones = [liq({ periodo: "2026-05" }), liq({ periodo: "2026-06" })];
    const r = resumenCotizacionesTrabajador(liquidaciones, "2026-01", "2026-12");
    expect(r.totales.afp).toBe(85_800 * 2);
    expect(r.totales.salud).toBe(52_500 * 2);
    expect(r.totales.afc).toBe(4_500 * 2);
    expect(r.totales.total).toBe(r.totales.afp + r.totales.salud + r.totales.afc);
  });

  it("retorna vacío (nunca inventa una fila) cuando no hay liquidaciones emitidas en el rango", () => {
    const r = resumenCotizacionesTrabajador([liq({ periodo: "2025-01", estado: "borrador" })], "2026-01", "2026-12");
    expect(r.filas).toEqual([]);
    expect(r.totales).toEqual({ afp: 0, salud: 0, afc: 0, total: 0 });
    expect(r.cantidadPeriodos).toBe(0);
  });

  it("usa '—' cuando la liquidación no tiene institución snapshot (dato legado)", () => {
    const liquidaciones = [
      liq({ periodo: "2026-06", descuentoAFP: { porcentaje: 11.44, monto: 85_800 } }),
    ];
    const r = resumenCotizacionesTrabajador(liquidaciones, "2026-01", "2026-12");
    expect(r.filas[0].afpInstitucion).toBe("—");
  });
});

describe("resumenCotizacionesPorObra", () => {
  it("agrupa por proyectoId + periodo y suma cargo trabajador y empleador", () => {
    const liquidaciones = [
      liq({
        trabajadorId: "t-1",
        proyectoId: "obra-A",
        periodo: "2026-06",
        costoEmpleador: {
          sueldoBruto: 750_000,
          sis: 12_150,
          mutual: 15_000,
          tasaMutualTotal: 0.02,
          afcEmpleador: 18_000,
          ccaf: 0,
          totalLeyesSocialesEmpleador: 45_150,
          costoTotalEmpleador: 795_150,
          reformaPrevisional: { capitalizacionIndividual: 0, rentabilidadProtegida: 0, seguroSocial: 0, total: 0, tasaTotal: 0 },
        },
      }),
      liq({
        trabajadorId: "t-2",
        proyectoId: "obra-A",
        periodo: "2026-06",
        costoEmpleador: {
          sueldoBruto: 750_000,
          sis: 12_150,
          mutual: 15_000,
          tasaMutualTotal: 0.02,
          afcEmpleador: 18_000,
          ccaf: 0,
          totalLeyesSocialesEmpleador: 45_150,
          costoTotalEmpleador: 795_150,
          reformaPrevisional: { capitalizacionIndividual: 0, rentabilidadProtegida: 0, seguroSocial: 0, total: 0, tasaTotal: 0 },
        },
      }),
      liq({ trabajadorId: "t-3", proyectoId: "obra-B", periodo: "2026-06" }),
    ];
    const filas = resumenCotizacionesPorObra(liquidaciones);
    expect(filas).toHaveLength(2);

    const obraA = filas.find((f) => f.proyectoId === "obra-A")!;
    expect(obraA.cantidadTrabajadores).toBe(2);
    expect(obraA.afpTrabajador).toBe(85_800 * 2);
    expect(obraA.sisEmpleador).toBe(12_150 * 2);
    expect(obraA.costoEmpleadorIncompleto).toBe(false);
    expect(obraA.totalGeneral).toBe(obraA.totalTrabajador + obraA.totalEmpleador);

    const obraB = filas.find((f) => f.proyectoId === "obra-B")!;
    // obra-B no trae costoEmpleador -> cargo empleador en 0 y se marca incompleto
    expect(obraB.sisEmpleador).toBe(0);
    expect(obraB.costoEmpleadorIncompleto).toBe(true);
  });

  it("incluye la cotización del empleador Ley 21.735 en el cargo empleador", () => {
    const filas = resumenCotizacionesPorObra([
      liq({
        proyectoId: "obra-A",
        periodo: "2026-11",
        costoEmpleador: {
          sueldoBruto: 1_000_000,
          sis: 17_800,
          mutual: 26_300,
          tasaMutualTotal: 0.0263,
          afcEmpleador: 24_000,
          ccaf: 0,
          totalLeyesSocialesEmpleador: 103_100,
          costoTotalEmpleador: 1_103_100,
          reformaPrevisional: { capitalizacionIndividual: 1_000, rentabilidadProtegida: 9_000, seguroSocial: 25_000, total: 35_000, tasaTotal: 0.035 },
        },
      }),
    ]);
    expect(filas[0].reformaEmpleador).toBe(35_000);
    // 2026-11: el SIS (17.800 en el snapshot) ya está dentro de los 35.000.
    expect(filas[0].sisEmpleador).toBe(0);
    expect(filas[0].totalEmpleador).toBe(26_300 + 24_000 + 35_000);
  });

  it("agrupa las liquidaciones sin proyectoId bajo proyectoId null en vez de descartarlas", () => {
    const liquidaciones = [liq({ trabajadorId: "t-1", proyectoId: undefined, periodo: "2026-06" })];
    const filas = resumenCotizacionesPorObra(liquidaciones);
    expect(filas).toHaveLength(1);
    expect(filas[0].proyectoId).toBeNull();
    expect(filas[0].cantidadTrabajadores).toBe(1);
  });

  it("excluye liquidaciones en borrador", () => {
    const liquidaciones = [liq({ proyectoId: "obra-A", periodo: "2026-06", estado: "borrador" })];
    expect(resumenCotizacionesPorObra(liquidaciones)).toEqual([]);
  });

  it("ordena por periodo descendente (más reciente primero)", () => {
    const liquidaciones = [
      liq({ trabajadorId: "t-1", proyectoId: "obra-A", periodo: "2026-01" }),
      liq({ trabajadorId: "t-2", proyectoId: "obra-A", periodo: "2026-06" }),
    ];
    const filas = resumenCotizacionesPorObra(liquidaciones);
    expect(filas.map((f) => f.periodo)).toEqual(["2026-06", "2026-01"]);
  });
});

describe("periodosEnRango", () => {
  it("lista los meses inclusive, cruzando año", () => {
    expect(periodosEnRango("2025-11", "2026-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });

  it("un solo mes", () => {
    expect(periodosEnRango("2026-09", "2026-09")).toEqual(["2026-09"]);
  });

  it("rango invertido o períodos inválidos devuelven vacío", () => {
    expect(periodosEnRango("2026-09", "2026-01")).toEqual([]);
    expect(periodosEnRango("", "2026-01")).toEqual([]);
    expect(periodosEnRango("2026-13", "2026-14")).toEqual([]);
  });

  it("se corta en el máximo para no disparar cientos de consultas", () => {
    expect(periodosEnRango("2000-01", "2026-12", 12)).toHaveLength(12);
  });
});
