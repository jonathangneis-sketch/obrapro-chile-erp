import { describe, it, expect } from "vitest";
import {
  porcentajeAFraccion,
  parametrosEmpleadorDesdePerfil,
  resolverIMMPeriodo,
  planIsapreUFDe,
  PLAN_ISAPRE_UF_MAXIMO_CORDURA,
  jornadaSemanalParaPeriodo,
  diasRemunerablesEnPeriodo,
  haberesNoImponiblesDelContrato,
  parametrosLiquidacionTrabajador,
} from "../parametrosLiquidacion";
import {
  IMM_VIGENTE,
  TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
  TASA_MUTUAL_ADICIONAL_TOPE,
} from "../previredIndicadores";
import { calcularLiquidacionCompleta } from "../liquidacionEngine";
import { resumenAusenciasPeriodo } from "../ausencias";
import { getTasaAFP } from "../previredIndicadores";

describe("porcentajeAFraccion", () => {
  it("acepta coma, punto y signo %", () => {
    expect(porcentajeAFraccion("1,7")).toBeCloseTo(0.017);
    expect(porcentajeAFraccion("0.95 %")).toBeCloseTo(0.0095);
    expect(porcentajeAFraccion(2)).toBeCloseTo(0.02);
  });
  it("vacío o texto no numérico → null", () => {
    expect(porcentajeAFraccion("")).toBeNull();
    expect(porcentajeAFraccion("abc")).toBeNull();
    expect(porcentajeAFraccion(undefined)).toBeNull();
  });
});

describe("parametrosEmpleadorDesdePerfil", () => {
  it("sin datos: tasa referencial marcada como no conocida y sin CCAF", () => {
    const p = parametrosEmpleadorDesdePerfil(null);
    expect(p.tasaMutualAdicional).toBe(TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL);
    expect(p.tasaMutualConocida).toBe(false);
    expect(p.afiliadaCCAF).toBe(false);
  });
  it("usa la tasa real de la empresa, incluido 0%", () => {
    expect(parametrosEmpleadorDesdePerfil({ tasaCotizacionAdicional: "0" }).tasaMutualAdicional).toBe(0);
    const p = parametrosEmpleadorDesdePerfil({ tasaCotizacionAdicional: "2,55", organismoLey16744: "museg" });
    expect(p.tasaMutualAdicional).toBeCloseTo(0.0255);
    expect(p.tasaMutualConocida).toBe(true);
    expect(p.organismoLey16744).toBe("museg");
  });
  it("topa la tasa adicional al máximo (DS 110 3,4 % + DS 67 6,8 % = 10,2 %)", () => {
    expect(TASA_MUTUAL_ADICIONAL_TOPE).toBeCloseTo(0.102, 9);
    expect(parametrosEmpleadorDesdePerfil({ tasaCotizacionAdicional: "12" }).tasaMutualAdicional).toBe(TASA_MUTUAL_ADICIONAL_TOPE);
    // 9 % ya no se recorta: cabe dentro de DS 110 + DS 67.
    expect(parametrosEmpleadorDesdePerfil({ tasaCotizacionAdicional: "9" }).tasaMutualAdicional).toBeCloseTo(0.09, 9);
  });
  it("solo está afiliada a CCAF si informa una caja válida", () => {
    expect(parametrosEmpleadorDesdePerfil({ cajaCompensacion: "los_andes" }).afiliadaCCAF).toBe(true);
    expect(parametrosEmpleadorDesdePerfil({ cajaCompensacion: "" }).afiliadaCCAF).toBe(false);
    expect(parametrosEmpleadorDesdePerfil({ cajaCompensacion: "otra" }).afiliadaCCAF).toBe(false);
  });
});

describe("resolverIMMPeriodo", () => {
  it("usa el IMM vigente en el mes liquidado", () => {
    expect(resolverIMMPeriodo("2025-04")).toBe(500_000);
    expect(resolverIMMPeriodo("2025-12")).toBe(529_000);
    expect(resolverIMMPeriodo("2026-03")).toBe(539_000);
    expect(resolverIMMPeriodo("2026-05")).toBe(IMM_VIGENTE);
    expect(resolverIMMPeriodo("2026-10")).toBe(IMM_VIGENTE);
  });
  it("período inválido → vigente", () => {
    expect(resolverIMMPeriodo("")).toBe(IMM_VIGENTE);
    expect(resolverIMMPeriodo(undefined)).toBe(IMM_VIGENTE);
  });
});

describe("planIsapreUFDe", () => {
  it("solo aplica a Isapre con plan > 0", () => {
    expect(planIsapreUFDe("isapre", 4.2)).toBe(4.2);
    expect(planIsapreUFDe("ISAPRE", 3)).toBe(3);
    expect(planIsapreUFDe("fonasa", 4.2)).toBeUndefined();
    expect(planIsapreUFDe("isapre", 0)).toBeUndefined();
    expect(planIsapreUFDe("isapre", undefined)).toBeUndefined();
  });
  it("un monto en pesos guardado como UF se ignora (cae al 7 % legal)", () => {
    // Antes: $85.000 se leía como 85.000 UF → ~$3.485 millones de cotización de salud.
    expect(planIsapreUFDe("isapre", 85000)).toBeUndefined();
    expect(planIsapreUFDe("isapre", PLAN_ISAPRE_UF_MAXIMO_CORDURA + 0.01)).toBeUndefined();
    expect(planIsapreUFDe("isapre", PLAN_ISAPRE_UF_MAXIMO_CORDURA)).toBe(PLAN_ISAPRE_UF_MAXIMO_CORDURA);
    expect(planIsapreUFDe("isapre", 12.5)).toBe(12.5);
  });
});

describe("jornadaSemanalParaPeriodo", () => {
  it("sin jornada pactada usa el máximo legal del período (Ley 21.561)", () => {
    expect(jornadaSemanalParaPeriodo("2026-03", undefined)).toBe(44);
    expect(jornadaSemanalParaPeriodo("2026-05", undefined)).toBe(42);
  });
  it("respeta la jornada parcial pactada", () => {
    expect(jornadaSemanalParaPeriodo("2026-10", 30)).toBe(30);
  });
  it("un contrato de 44 h queda en 42 h desde la reducción legal", () => {
    expect(jornadaSemanalParaPeriodo("2026-10", 44)).toBe(42);
  });
  it("jornada exenta no tiene jornada para valorizar horas extra", () => {
    expect(jornadaSemanalParaPeriodo("2026-10", 42, "exenta")).toBeUndefined();
  });
});

describe("diasRemunerablesEnPeriodo", () => {
  it("mes completo = 30, incluso en febrero o meses de 31 días", () => {
    expect(diasRemunerablesEnPeriodo("2026-02", "2025-01-10")).toBe(30);
    expect(diasRemunerablesEnPeriodo("2026-10", "2025-01-10")).toBe(30);
    expect(diasRemunerablesEnPeriodo("2026-10")).toBe(30);
  });
  it("ingreso a mitad de mes cuenta días calendario vigentes", () => {
    expect(diasRemunerablesEnPeriodo("2026-10", "2026-10-20")).toBe(12);
    expect(diasRemunerablesEnPeriodo("2026-09", "2026-09-16")).toBe(15);
  });
  it("ingreso el día 1 es mes completo", () => {
    expect(diasRemunerablesEnPeriodo("2026-10", "2026-10-01")).toBe(30);
  });
  it("término dentro del mes", () => {
    expect(diasRemunerablesEnPeriodo("2026-10", "2025-01-01", "2026-10-10")).toBe(10);
  });
  it("fuera del período → 0", () => {
    expect(diasRemunerablesEnPeriodo("2026-10", "2026-11-02")).toBe(0);
    expect(diasRemunerablesEnPeriodo("2026-10", "2025-01-01", "2026-09-30")).toBe(0);
  });
});

describe("haberesNoImponiblesDelContrato", () => {
  it("proporciona colación y movilización a los días remunerados", () => {
    const items = haberesNoImponiblesDelContrato({ bonoColacion: 60_000, bonoMovilizacion: 30_000 }, 15);
    expect(items.map((i) => i.monto)).toEqual([30_000, 15_000]);
    expect(items.every((i) => i.tipo === "haber_no_imponible")).toBe(true);
  });
  it("sin contrato o sin montos → vacío", () => {
    expect(haberesNoImponiblesDelContrato(undefined, 30)).toEqual([]);
    expect(haberesNoImponiblesDelContrato({}, 30)).toEqual([]);
  });
});

describe("parametrosLiquidacionTrabajador → motor", () => {
  it("el plan Isapre pactado reemplaza el 7% cuando es mayor", () => {
    const empleador = parametrosEmpleadorDesdePerfil({ tasaCotizacionAdicional: "0,95" });
    const p = parametrosLiquidacionTrabajador({
      periodo: "2026-10",
      trabajador: { prevision: "isapre", valorPlanSalud: 5, fechaIngresoISO: "2024-03-01" },
      contrato: { jornadaHorasSemanales: 42, bonoColacion: 50_000 },
      empleador,
    });
    const uf = 39_000;
    const r = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: p.diasTrabajados,
      horasExtras: 0,
      itemsHaberesNoImponibles: p.itemsHaberesNoImponiblesContrato,
      tasaAFP: getTasaAFP("habitat"),
      tipoContrato: "indefinido",
      valorUF: uf,
      planIsapreUF: p.planIsapreUF,
      jornadaSemanalHoras: p.jornadaSemanalHoras,
      immMensual: p.immMensual,
      periodo: p.periodo,
      tasaMutualAdicional: p.tasaMutualAdicional,
      afiliadaCCAF: p.afiliadaCCAF,
    });
    expect(r.descuentoSalud.monto).toBe(5 * uf);
    expect(r.totalNoImponible).toBe(50_000);
    expect(p.tasaMutualAdicional).toBeCloseTo(0.0095);
  });
});

describe("licencias y permisos en la liquidación", () => {
  it("una licencia de 10 días deja 20 días pagados y prorratea la colación", () => {
    const empleador = parametrosEmpleadorDesdePerfil({});
    const ausencias = resumenAusenciasPeriodo(
      [{ organizationId: "o", trabajadorId: "t1", tipo: "licencia_medica", fechaInicio: "2026-10-05", fechaFin: "2026-10-14", dias: 10, estado: "registrada" }],
      "t1",
      "2026-10",
    );
    const p = parametrosLiquidacionTrabajador({
      periodo: "2026-10",
      trabajador: { fechaIngresoISO: "2024-03-01" },
      contrato: { bonoColacion: 60_000 },
      empleador,
      ausencias,
    });
    expect(p.diasVigentes).toBe(30);
    expect(p.diasTrabajados).toBe(20);
    expect(p.ausencias.diasLicencia).toBe(10);
    expect(p.itemsHaberesNoImponiblesContrato[0].monto).toBe(40_000);
  });

  it("un permiso legal pagado no descuenta días", () => {
    const ausencias = resumenAusenciasPeriodo(
      [{ organizationId: "o", trabajadorId: "t1", tipo: "permiso_matrimonio", fechaInicio: "2026-10-05", fechaFin: "2026-10-09", dias: 5, estado: "registrada" }],
      "t1",
      "2026-10",
    );
    const p = parametrosLiquidacionTrabajador({
      periodo: "2026-10",
      trabajador: { fechaIngresoISO: "2024-03-01" },
      empleador: parametrosEmpleadorDesdePerfil({}),
      ausencias,
    });
    expect(p.diasTrabajados).toBe(30);
    expect(p.ausencias.diasPermisoPagado).toBe(5);
  });
});

describe("rebaja de salud en el impuesto único (Art. 42 N°1 LIR)", () => {
  it("un plan Isapre caro se descuenta completo pero solo rebaja hasta el 7% del tope imponible", () => {
    const uf = 39_000;
    const base = {
      sueldoBase: 2_500_000,
      diasTrabajados: 30,
      horasExtras: 0,
      tasaAFP: getTasaAFP("habitat"),
      tipoContrato: "indefinido" as const,
      valorUF: uf,
      periodo: "2026-10",
    };
    const r = calcularLiquidacionCompleta({ ...base, planIsapreUF: 10 });
    expect(r.descuentoSalud.monto).toBe(10 * uf);
    const topeRebaja = Math.round(0.07 * 90 * uf);
    expect(r.baseTributable).toBe(
      r.totalImponible - r.descuentoAFP.monto - topeRebaja - r.descuentoSeguroCesantia,
    );
  });
});

describe("asignación familiar en la liquidación (tramo y cargas de la ficha)", () => {
  it("entra como haber no imponible junto a colación y no cambia el imponible", async () => {
    const { avisoAsignacionFamiliar } = await import("../parametrosLiquidacion");
    const p = parametrosLiquidacionTrabajador({
      periodo: "2026-12",
      trabajador: { fechaIngresoISO: "2024-03-01", asignacionFamiliar: { tramo: "A", numeroCargas: 1 } },
      contrato: { bonoColacion: 50_000 },
      empleador: parametrosEmpleadorDesdePerfil({}),
      idSufijo: "-t9",
    });
    const af = p.itemsHaberesNoImponiblesContrato.find((i) => i.id === "asig-familiar-t9");
    expect(af?.monto).toBe(22_601);
    expect(af?.tipo).toBe("haber_no_imponible");
    expect(p.asignacionFamiliar.tramo).toBe("A");
    const base = {
      sueldoBase: 600_000,
      diasTrabajados: p.diasTrabajados,
      horasExtras: 0,
      tasaAFP: getTasaAFP("habitat"),
      tipoContrato: "indefinido" as const,
      valorUF: 39_000,
      periodo: p.periodo,
      jornadaSemanalHoras: p.jornadaSemanalHoras,
    };
    const con = calcularLiquidacionCompleta({ ...base, itemsHaberesNoImponibles: p.itemsHaberesNoImponiblesContrato });
    const sin = calcularLiquidacionCompleta({ ...base, itemsHaberesNoImponibles: [] });
    expect(con.totalImponible).toBe(sin.totalImponible);
    expect(con.totalNoImponible).toBe(50_000 + 22_601);
    expect(con.alcanceLiquido - sin.alcanceLiquido).toBe(50_000 + 22_601);
    expect(avisoAsignacionFamiliar(p.asignacionFamiliar)).toEqual([]);
  });

  it("licencia de 10 días: la asignación se paga por 20 días", () => {
    const ausencias = resumenAusenciasPeriodo(
      [{ organizationId: "o", trabajadorId: "t1", tipo: "licencia_medica", fechaInicio: "2026-10-05", fechaFin: "2026-10-14", dias: 10, estado: "registrada" }],
      "t1",
      "2026-10",
    );
    const p = parametrosLiquidacionTrabajador({
      periodo: "2026-10",
      trabajador: { fechaIngresoISO: "2024-03-01", asignacionFamiliar: { tramo: "B", numeroCargas: 3 } },
      empleador: parametrosEmpleadorDesdePerfil({}),
      ausencias,
    });
    expect(p.asignacionFamiliar.monto).toBe(Math.round(3 * 13_870 * (20 / 30)));
  });

  it("enero 2027 muestra el aviso del decreto pendiente", async () => {
    const { avisoAsignacionFamiliar } = await import("../parametrosLiquidacion");
    const p = parametrosLiquidacionTrabajador({
      periodo: "2027-01",
      trabajador: { fechaIngresoISO: "2024-03-01", asignacionFamiliar: { tramo: "A", numeroCargas: 1 } },
      empleador: parametrosEmpleadorDesdePerfil({}),
    });
    const avisos = avisoAsignacionFamiliar(p.asignacionFamiliar);
    expect(avisos).toHaveLength(1);
    expect(avisos[0].codigo).toBe("asignacion_familiar_pendiente_decreto");
    expect(avisos[0].severidad).toBe("advertencia");
  });
});
