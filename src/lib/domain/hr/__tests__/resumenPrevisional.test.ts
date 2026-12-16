import { describe, it, expect } from "vitest";
import {
  filasPrevisionalesDesdeLiquidaciones,
  totalizarFilasPrevisionales,
  resumenPrevisionalPorObra,
} from "../resumenPrevisional";
import type { LiquidacionSueldo } from "../remuneracionesTypes";

function liq(parcial: Partial<LiquidacionSueldo>): LiquidacionSueldo {
  return {
    id: "t1_2026-08",
    organizationId: "o",
    trabajadorId: "t1",
    trabajadorNombre: "Ana Pérez",
    trabajadorRut: "11.111.111-1",
    tipoContrato: "indefinido",
    periodo: "2026-08",
    diasTrabajados: 30,
    sueldoBase: 1_000_000,
    horasExtrasMonto: 0,
    gratificacionLegal: 0,
    totalImponible: 1_000_000,
    asignacionMovilizacion: 0,
    asignacionColacion: 0,
    totalNoImponible: 0,
    totalHaberes: 1_000_000,
    descuentoAFP: { porcentaje: 11.44, monto: 114_400, institucion: "Habitat" },
    descuentoSalud: { porcentaje: 7, monto: 70_000, institucion: "Fonasa" },
    descuentoSeguroCesantia: 6_000,
    totalDescuentos: 190_400,
    alcanceLiquido: 809_600,
    estado: "emitida",
    generadaEn: "2026-08-31T00:00:00.000Z",
    ...parcial,
  } as LiquidacionSueldo;
}

describe("filasPrevisionalesDesdeLiquidaciones", () => {
  it("ignora borradores: no se declaran cotizaciones que aún no existen", () => {
    const filas = filasPrevisionalesDesdeLiquidaciones(
      [
        liq({ estado: "borrador" }),
        liq({ id: "t2_2026-08", trabajadorId: "t2", estado: "pagada" }),
      ],
      40_000,
    );
    expect(filas).toHaveLength(1);
    expect(filas[0].id).toBe("t2_2026-08");
  });

  it("usa lo realmente descontado y el snapshot del costo empleador", () => {
    const [f] = filasPrevisionalesDesdeLiquidaciones(
      [
        liq({
          costoEmpleador: {
            sis: 16_200,
            mutual: 18_500,
            afcEmpleador: 24_000,
          } as LiquidacionSueldo["costoEmpleador"],
          horasExtrasMonto: 50_000,
          totalImponible: 1_050_000,
        }),
      ],
      40_000,
    );
    expect(f.rentaImponible).toBe(1_050_000); // incluye horas extra, no solo el sueldo base
    expect(f.afp).toBe(114_400);
    expect(f.salud).toBe(70_000);
    expect(f.cesantiaTrab).toBe(6_000);
    // Período 2026-08: el SIS ya va dentro del 3,5 % de la reforma, no aparte.
    expect(f.sis).toBe(0);
    expect(f.sisEnReforma).toBe(16_200);
    expect(f.mutual).toBe(18_500);
    expect(f.cesantiaEmp).toBe(24_000);
    expect(f.liquido).toBe(809_600);
  });

  it("sin snapshot de costo empleador recalcula con el tope imponible", () => {
    // 200 millones de imponible, UF 40.000 -> tope 90 UF = 3.600.000
    const [f] = filasPrevisionalesDesdeLiquidaciones(
      [liq({ totalImponible: 200_000_000 })],
      40_000,
    );
    // 2026-08: SIS (1,78 %) informativo dentro de la reforma; nada aparte.
    expect(f.sis).toBe(0);
    expect(f.sisEnReforma).toBe(Math.round(3_600_000 * 0.0178));
  });

  it("antes de ago-2026 el SIS se paga aparte y no hay SIS dentro de la reforma", () => {
    const [f] = filasPrevisionalesDesdeLiquidaciones(
      [
        liq({
          periodo: "2026-07",
          costoEmpleador: { sis: 17_800, mutual: 9_300, afcEmpleador: 24_000 } as LiquidacionSueldo["costoEmpleador"],
        }),
      ],
      40_000,
    );
    expect(f.sis).toBe(17_800);
    expect(f.sisEnReforma).toBe(0);
  });

  it("desde nov-2026 usa el SIS 1,79 % al recalcular", () => {
    const [f] = filasPrevisionalesDesdeLiquidaciones(
      [liq({ periodo: "2026-11", totalImponible: 1_000_000 })],
      40_000,
    );
    expect(f.sisEnReforma).toBe(17_900);
    expect(f.sis).toBe(0);
  });
});

describe("totalizarFilasPrevisionales", () => {
  it("suma cesantía trabajador + empleador y cuenta AFP no reconocidas", () => {
    const filas = filasPrevisionalesDesdeLiquidaciones(
      [
        liq({
          costoEmpleador: {
            sis: 10,
            mutual: 20,
            afcEmpleador: 30,
          } as LiquidacionSueldo["costoEmpleador"],
        }),
        liq({
          id: "t2_2026-08",
          trabajadorId: "t2",
          descuentoAFP: {
            porcentaje: 0,
            monto: 0,
            institucion: "AFP Inventada",
          },
          costoEmpleador: {
            sis: 1,
            mutual: 2,
            afcEmpleador: 3,
          } as LiquidacionSueldo["costoEmpleador"],
        }),
      ],
      40_000,
    );
    const t = totalizarFilasPrevisionales(filas);
    expect(t.totalTrabajadores).toBe(2);
    expect(t.totalSIS).toBe(0); // 2026-08: dentro de la reforma
    expect(t.totalSISEnReforma).toBe(11);
    expect(t.totalCesantia).toBe(6_000 + 30 + 6_000 + 3);
    expect(t.trabajadoresAfpNoReconocida).toBe(1);
    expect(t.totalAPagar).toBe(
      t.totalAFP + t.totalSalud + t.totalCesantia + t.totalMutual + t.totalSIS + t.totalReforma,
    );
  });
});

describe("resumenPrevisionalPorObra", () => {
  const costo = {
    sis: 16_200,
    mutual: 18_500,
    afcEmpleador: 24_000,
  } as LiquidacionSueldo["costoEmpleador"];

  it("agrupa por la obra del snapshot de la liquidación, no por la obra actual del trabajador", () => {
    const r = resumenPrevisionalPorObra(
      [
        liq({
          id: "t1_2026-08",
          trabajadorId: "t1",
          proyectoId: "obraA",
          costoEmpleador: costo,
        }),
        liq({
          id: "t2_2026-08",
          trabajadorId: "t2",
          proyectoId: "obraB",
          costoEmpleador: costo,
        }),
      ],
      40_000,
      () => "obraZ", // el trabajador fue trasladado después: no debe re-asignar el mes cerrado
    );
    expect(r.map((x) => x.proyectoId).sort()).toEqual(["obraA", "obraB"]);
  });

  it("si la liquidación no trae obra usa la actual del trabajador, y si no hay ninguna la reporta aparte", () => {
    const r = resumenPrevisionalPorObra(
      [
        liq({ id: "t1_2026-08", trabajadorId: "t1", costoEmpleador: costo }),
        liq({ id: "t2_2026-08", trabajadorId: "t2", costoEmpleador: costo }),
      ],
      40_000,
      (id) => (id === "t1" ? "obraA" : undefined),
    );
    expect(r.find((x) => x.proyectoId === "obraA")?.totalTrabajadores).toBe(1);
    expect(r.find((x) => x.proyectoId === null)?.totalTrabajadores).toBe(1);
  });

  it("excluye borradores y totaliza AFP+salud+AFC+mutual+SIS+reforma", () => {
    const r = resumenPrevisionalPorObra(
      [
        liq({ proyectoId: "obraA", costoEmpleador: costo }),
        liq({
          id: "t2_2026-08",
          trabajadorId: "t2",
          proyectoId: "obraA",
          estado: "borrador",
        }),
      ],
      40_000,
    );
    expect(r).toHaveLength(1);
    expect(r[0].totalTrabajadores).toBe(1);
    // Sin snapshot de la reforma se recalcula: 3,5 % (tramo desde 2026-08)
    // sobre el imponible de 1.000.000.
    expect(r[0].totalReforma).toBe(35_000);
    expect(r[0].totalAPagar).toBe(
      // SIS (16.200) NO se suma: ya está dentro de los 35.000 de la reforma.
      114_400 + 70_000 + 6_000 + 24_000 + 18_500 + 35_000,
    );
  });

  it("usa la cotización Ley 21.735 guardada en la liquidación al emitir", () => {
    const r = resumenPrevisionalPorObra(
      [
        liq({
          proyectoId: "obraA",
          costoEmpleador: {
            ...costo,
            reformaPrevisional: {
              capitalizacionIndividual: 1_000,
              rentabilidadProtegida: 9_000,
              seguroSocial: 25_000,
              total: 35_123,
              tasaTotal: 0.035,
            },
          } as LiquidacionSueldo["costoEmpleador"],
        }),
      ],
      40_000,
    );
    expect(r[0].totalReforma).toBe(35_123);
  });
});
