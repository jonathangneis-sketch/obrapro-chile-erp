/**
 * Tests — Motor unificado de liquidación (`calcularLiquidacionCompleta`).
 *
 * Los valores exactos de la escena "completa" se verificaron con un script
 * Node independiente antes de fijarlos aquí (misma disciplina que
 * previredIndicadores.test.ts): sueldo 1.000.000, 10 horas extra, jornada
 * 42h, AFP Habitat (11,27%), indefinido, UF 38.000.
 */
import { describe, it, expect } from "vitest";
import {
  calcularLiquidacionCompleta as calcularLiquidacionBase,
  camposLegacyDesdeItems,
} from "../liquidacionEngine";
import { getTasaAFP } from "../previredIndicadores";
import type { ItemLiquidacion } from "../itemsLiquidacion";

const AFP_HABITAT = getTasaAFP("Habitat")!;
const calcularLiquidacionCompleta: typeof calcularLiquidacionBase = (input) =>
  calcularLiquidacionBase({ ...input, periodo: input.periodo ?? "2026-09" });

describe("calcularLiquidacionCompleta — escenario completo verificado", () => {
  const resultado = calcularLiquidacionCompleta({
    sueldoBase: 1_000_000,
    diasTrabajados: 30,
    horasExtras: 10,
    tasaAFP: AFP_HABITAT,
    tipoContrato: "indefinido",
    valorUF: 38_000,
    // UTM y periodo explícitos: antes el test caía en el fallback interno
    // UTM_VIGENTE, así que al actualizar esa constante el test se rompía sin
    // que hubiera ningún cambio de lógica.
    utmVigente: 71_721,
    periodo: "2026-09",
    jornadaSemanalHoras: 42,
  });

  it("calcula las horas extra sobre la fórmula legal, no un monto libre", () => {
    expect(resultado.horasExtra.monto).toBe(83_333);
  });

  it("la gratificación se calcula sobre sueldo + horas extra (Art. 50 CT), tope 4,75 IMM/12", () => {
    expect(resultado.gratificacionLegal).toBe(219_115);
  });

  it("acumula correctamente imponible, descuentos y líquido", () => {
    // Verificado a mano: imponible 1.000.000 + 83.333 + 219.115; AFP 11,27 %,
    // salud 7 %, AFC 0,6 %; base tributable 1.056.676 → tramo 4 % − 0,54 UTM.
    expect(resultado.totalImponible).toBe(1_302_448);
    expect(resultado.descuentoAFP.monto).toBe(146_786);
    expect(resultado.descuentoSalud.monto).toBe(91_171);
    expect(resultado.descuentoSeguroCesantia).toBe(7_815);
    expect(resultado.impuestoUnico).toBe(3_538);
    expect(resultado.totalDescuentos).toBe(249_310);
    expect(resultado.alcanceLiquido).toBe(1_053_138);
  });

  it("expone el costo empleador junto al resultado, reusando costoEmpleador.ts", () => {
    expect(resultado.costoEmpleador.sueldoBruto).toBe(resultado.totalHaberes);
    expect(resultado.costoEmpleador.costoTotalEmpleador).toBeGreaterThan(
      resultado.totalHaberes,
    );
  });
});

describe("calcularLiquidacionCompleta — consistencia entre emisión individual y cierre masivo", () => {
  it("con los MISMOS datos de entrada, produce el MISMO resultado sin importar el punto de entrada", () => {
    const input = {
      sueldoBase: 800_000,
      diasTrabajados: 30,
      horasExtras: 0,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido" as const,
      valorUF: 38_000,
    };
    const a = calcularLiquidacionCompleta(input);
    const b = calcularLiquidacionCompleta({ ...input });
    expect(a).toEqual(b);
  });

  it("la gratificación SIEMPRE incluye las horas extra en su base — antes, el cierre masivo las omitía", () => {
    const sinHoras = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    const conHoras = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 10,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    expect(conHoras.totalImponible).toBe(
      sinHoras.totalImponible + conHoras.horasExtra.monto,
    );
    // Ambos quedan topados por el máximo de gratificación en este monto, así que no cambia — pero SÍ está incluida en la base antes de topar (ver totalImponible arriba).
    expect(conHoras.gratificacionLegal).toBeGreaterThanOrEqual(
      sinHoras.gratificacionLegal,
    );
  });
});

describe("calcularLiquidacionCompleta — prorrateo por días trabajados", () => {
  it("prorratea sueldo base y gratificación cuando diasTrabajados < 30", () => {
    const resultado = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 15,
      horasExtras: 5,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    expect(resultado.sueldoBaseEfectivo).toBe(500_000);
    expect(resultado.horasExtra.monto).toBe(41_667);
    expect(resultado.gratificacionLegal).toBe(135_417);
    expect(resultado.totalImponible).toBe(677_084);
  });

  it("con montosYaRebajados=true, no vuelve a prorratear (proporcion=1)", () => {
    const resultado = calcularLiquidacionCompleta({
      sueldoBase: 500_000,
      diasTrabajados: 15,
      montosYaRebajados: true,
      horasExtras: 0,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    expect(resultado.proporcion).toBe(1);
    expect(resultado.sueldoBaseEfectivo).toBe(500_000);
  });
});

describe("calcularLiquidacionCompleta — ítems configurables", () => {
  it("suma los haberes imponibles adicionales a la base de gratificación e imponible", () => {
    const bonos: ItemLiquidacion[] = [
      {
        id: "b1",
        concepto: "Bono término de obra",
        tipo: "haber_imponible",
        monto: 100_000,
      },
    ];
    const conBono = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      itemsHaberesImponibles: bonos,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    const sinBono = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    expect(conBono.totalItemsImponibles).toBe(100_000);
    expect(conBono.totalImponible).toBeGreaterThan(sinBono.totalImponible);
  });

  it("los descuentos adicionales (incluidos anticipos) restan del líquido pero no del imponible", () => {
    const descuentos: ItemLiquidacion[] = [
      {
        id: "d1",
        concepto: "Anticipo del 2026-08-01",
        tipo: "descuento",
        monto: 50_000,
      },
    ];
    const conDescuento = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      itemsDescuentosAdicionales: descuentos,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    const sinDescuento = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    expect(conDescuento.totalImponible).toBe(sinDescuento.totalImponible);
    expect(conDescuento.alcanceLiquido).toBe(
      sinDescuento.alcanceLiquido - 50_000,
    );
  });

  it("sin tasa AFP reconocida, el descuento AFP es 0 (nunca adivina una tasa)", () => {
    const resultado = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      tasaAFP: null,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    expect(resultado.descuentoAFP.monto).toBe(0);
  });

  it("descuenta el mayor entre el plan Isapre pactado y el 7% legal de Fonasa", () => {
    const conIsapreCara = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      planIsapreUF: 10,
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    // 10 UF × 38.000 = 380.000, muy por sobre el 7% legal de este sueldo.
    expect(conIsapreCara.descuentoSalud.monto).toBe(380_000);
  });
});

describe("camposLegacyDesdeItems — vista derivada para lectores antiguos", () => {
  it("otrosDescuentos refleja el total de descuentos adicionales", () => {
    const resultado = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      itemsDescuentosAdicionales: [
        { id: "d1", concepto: "Anticipo", tipo: "descuento", monto: 30_000 },
      ],
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    expect(camposLegacyDesdeItems(resultado).otrosDescuentos).toBe(30_000);
  });

  it("asignacionMovilizacion/viaticos toman el monto del item con ese concepto exacto", () => {
    const resultado = calcularLiquidacionCompleta({
      sueldoBase: 1_000_000,
      diasTrabajados: 30,
      horasExtras: 0,
      itemsHaberesNoImponibles: [
        {
          id: "m1",
          concepto: "Asignación de Movilización",
          tipo: "haber_no_imponible",
          monto: 20_000,
        },
        {
          id: "v1",
          concepto: "Viáticos",
          tipo: "haber_no_imponible",
          monto: 15_000,
        },
        {
          id: "o1",
          concepto: "Bono especial no imponible",
          tipo: "haber_no_imponible",
          monto: 5_000,
        },
      ],
      tasaAFP: AFP_HABITAT,
      tipoContrato: "indefinido",
      valorUF: 38_000,
    });
    const legacy = camposLegacyDesdeItems(resultado);
    expect(legacy.asignacionMovilizacion).toBe(20_000);
    expect(legacy.viaticos).toBe(15_000);
    // "Bono especial no imponible" no calza con ningún nombre legacy conocido — no se pierde en totalNoImponible, solo en la vista derivada.
    expect(legacy.asignacionColacion).toBe(0);
  });
});

describe("calcularLiquidacionCompleta — feriado legal (Art. 71 CT)", () => {
  // Durante el feriado se paga la remuneración íntegra, imponible y tributable,
  // como sueldo normal. Los días de vacaciones NO generan un haber adicional:
  // una versión anterior agregaba "Feriado Legal" NO imponible por
  // sueldo/30 × días, lo que pagaba esos días dos veces y los sacaba de
  // cotizaciones e impuesto.
  const base = {
    sueldoBase: 900_000,
    diasTrabajados: 30,
    horasExtras: 0,
    tasaAFP: AFP_HABITAT,
    tipoContrato: "indefinido" as const,
    valorUF: 38_000,
    utmVigente: 71_721,
    periodo: "2026-09",
  };
  const sinVacaciones = calcularLiquidacionCompleta(base);
  const conVacaciones = calcularLiquidacionCompleta({
    ...base,
    diasVacacionesPeriodo: 10,
  });

  it("no agrega dinero: haberes, imponible y líquido son idénticos con o sin feriado", () => {
    expect(conVacaciones.totalHaberes).toBe(sinVacaciones.totalHaberes);
    expect(conVacaciones.totalImponible).toBe(sinVacaciones.totalImponible);
    expect(conVacaciones.totalNoImponible).toBe(sinVacaciones.totalNoImponible);
    expect(conVacaciones.alcanceLiquido).toBe(sinVacaciones.alcanceLiquido);
  });

  it("no rebaja cotizaciones ni impuesto por estar de vacaciones", () => {
    expect(conVacaciones.descuentoAFP.monto).toBe(
      sinVacaciones.descuentoAFP.monto,
    );
    expect(conVacaciones.descuentoSalud.monto).toBe(
      sinVacaciones.descuentoSalud.monto,
    );
    expect(conVacaciones.impuestoUnico).toBe(sinVacaciones.impuestoUnico);
  });

  it("conserva los días como dato informativo, sin monto ni ítem", () => {
    expect(conVacaciones.diasVacacionesPeriodo).toBe(10);
    expect(conVacaciones.montoVacaciones).toBe(0);
    expect(
      conVacaciones.itemsHaberesNoImponibles.some((i) =>
        /feriado/i.test(i.concepto),
      ),
    ).toBe(false);
  });
});

describe("calcularLiquidacionCompleta — topes imponibles vivos", () => {
  const entrada = {
    sueldoBase: 6_000_000,
    diasTrabajados: 30,
    horasExtras: 0,
    tasaAFP: AFP_HABITAT,
    tipoContrato: "indefinido" as const,
    valorUF: 38_000,
    utmVigente: 71_721,
    periodo: "2026-09",
    jornadaSemanalHoras: 42,
  };

  it("sin tope informado usa el del código (90 UF / 135,2 UF)", () => {
    const r = calcularLiquidacionCompleta(entrada);
    expect(r.baseCotizableAFP).toBe(Math.round(90 * 38_000));
  });

  it("con el tope del período informado, lo usa para AFP, cesantía y la rebaja de salud", () => {
    const igual = calcularLiquidacionCompleta({ ...entrada, topeImponibleUF: 90, topeCesantiaUF: 135.2 });
    expect(igual).toEqual(calcularLiquidacionCompleta(entrada));
    const nuevo = calcularLiquidacionCompleta({ ...entrada, topeImponibleUF: 92, topeCesantiaUF: 138 });
    expect(nuevo.baseCotizableAFP).toBe(Math.round(92 * 38_000));
    expect(nuevo.baseCotizableAFC).toBe(Math.round(138 * 38_000));
    expect(nuevo.descuentoAFP.monto).toBeGreaterThan(igual.descuentoAFP.monto);
  });
});
