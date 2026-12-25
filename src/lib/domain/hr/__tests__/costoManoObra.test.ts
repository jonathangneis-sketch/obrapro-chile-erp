/**
 * COSTO DE MANO DE OBRA IMPUTABLE A LA PARTIDA — cobertura de un módulo que no
 * tenía ninguna.
 *
 * POR QUÉ IMPORTA QUE ESTÉ PROBADO
 * --------------------------------
 * Este módulo nació para corregir un error concreto que su propia cabecera
 * documenta: en una obra, el costo real de la mano de obra era $0, porque el
 * cálculo aproximado que existía se descartaba sin usarlo. Es decir, todo el
 * control de costos de obra —rentabilidad por partida, desviación contra
 * presupuesto, cierre financiero— se apoya en este número.
 *
 * Un error acá no se ve: la obra sigue mostrando cifras, solo que equivocadas,
 * y la decisión de seguir o parar una partida se toma sobre ellas. Era uno de
 * los cuatro módulos de dominio sin tests.
 *
 * CRITERIO DE LOS ASERTOS
 * -----------------------
 * Las tasas legales (SIS, mutual, AFC) se importan en vez de teclearse: si el
 * legislador las cambia, estos tests deben seguir pasando con el valor nuevo,
 * no romperse. Lo que se fija acá es la FÓRMULA y las reglas de imputación, que
 * son las que no deben cambiar sin que alguien se entere.
 */
import { describe, it, expect } from "vitest";
import {
  valorHoraOrdinaria,
  calcularCostoDia,
  calcularDeltaImputacion,
  DIAS_MES_REMUNERACIONAL,
  RECARGO_HORA_EXTRA,
  tasaLeyesSocialesEmpleadorSinAFC,
} from "../costoManoObra";
import {
  TASA_MUTUAL_BASICA,
  getTasaCesantiaEmpleador,
  resolverJornadaSemanalMaxima,
} from "../previredIndicadores";

const SUELDO = 600000;

describe("constantes normativas", () => {
  it("usa el mes remuneracional chileno de 30 días", () => {
    expect(DIAS_MES_REMUNERACIONAL).toBe(30);
  });

  it("resuelve la jornada máxima para la fecha actual según la Ley 21.561", () => {
    const jornadaActual = resolverJornadaSemanalMaxima("2026-10-23");
    expect([40, 42, 44, 45]).toContain(jornadaActual);
    expect(valorHoraOrdinaria(SUELDO, jornadaActual)).toBeCloseTo(
      ((SUELDO / 30) * 28) / (jornadaActual * 4),
      6,
    );
  });

  it("usa el recargo mínimo del 50% para la hora extra (Art. 32 CT)", () => {
    expect(RECARGO_HORA_EXTRA).toBe(0.5);
  });
});

describe("valorHoraOrdinaria", () => {
  it("con 42 h la hora extra es sueldo × 0,0083333 (ejemplo publicado por la DT)", () => {
    // DT: sueldo ÷ 30 × 28 ÷ 168, más 50 %. 900.000 → hora $5.000, extra $7.500.
    expect(valorHoraOrdinaria(900_000, 42)).toBeCloseTo(5_000, 6);
    expect(valorHoraOrdinaria(900_000, 42) * (1 + RECARGO_HORA_EXTRA)).toBeCloseTo(900_000 * 0.0083333, 0);
  });

  it("aplica la fórmula de la DT: (sueldo ÷ 30) × 28 ÷ (jornada semanal × 4)", () => {
    const jornadaActual = resolverJornadaSemanalMaxima("2026-10-23");
    expect(valorHoraOrdinaria(SUELDO, jornadaActual)).toBeCloseTo(
      ((SUELDO / 30) * 28) / (jornadaActual * 4),
      6,
    );
  });

  it("una jornada parcial encarece la hora (Art. 40 bis)", () => {
    // El mismo sueldo repartido en menos horas vale más por hora. Si esto se
    // invirtiera, las horas extra de un trabajador part-time se pagarían de
    // menos.
    expect(valorHoraOrdinaria(SUELDO, 21)).toBeGreaterThan(
      valorHoraOrdinaria(SUELDO, 42),
    );
  });

  it("es proporcional al sueldo", () => {
    expect(valorHoraOrdinaria(SUELDO * 2, 42)).toBeCloseTo(
      valorHoraOrdinaria(SUELDO, 42) * 2,
      6,
    );
  });

  it("devuelve 0 ante entradas sin sentido en vez de infinito o NaN", () => {
    // Una división por cero silenciosa se propagaría como NaN a todo el costo
    // de la obra y recién se vería en el informe final.
    expect(valorHoraOrdinaria(0, 42)).toBe(0);
    expect(valorHoraOrdinaria(-1000, 42)).toBe(0);
    expect(valorHoraOrdinaria(SUELDO, 0)).toBe(0);
    expect(valorHoraOrdinaria(SUELDO, -5)).toBe(0);
  });
});

describe("calcularCostoDia — qué días se imputan a la partida", () => {
  it("un día presente cuesta el sueldo diario más las leyes sociales", () => {
    const c = calcularCostoDia({ sueldoBase: SUELDO, estado: "presente", fecha: "2026-10-15" });
    const sueldoDia = SUELDO / 30;
    // oct-2026: la reforma (3,5 %) ya incluye el SIS.
    const tasas =
      tasaLeyesSocialesEmpleadorSinAFC("2026-10") +
      getTasaCesantiaEmpleador("indefinido");
    expect(tasaLeyesSocialesEmpleadorSinAFC("2026-10")).toBeCloseTo(TASA_MUTUAL_BASICA + 0.035, 9);

    expect(c.sueldoDia).toBeCloseTo(sueldoDia, 6);
    expect(c.sobresueldo).toBe(0);
    expect(c.leyesSociales).toBeCloseTo(sueldoDia * tasas, 6);
    expect(c.total).toBe(Math.round(sueldoDia * (1 + tasas)));
  });

  it("el costo empleador es MAYOR que el sueldo diario — ese es el punto del módulo", () => {
    // Imputar `sueldoBase / 30` subvalora el costo de obra de forma sistemática.
    const c = calcularCostoDia({ sueldoBase: SUELDO, estado: "presente" });
    expect(c.total).toBeGreaterThan(SUELDO / 30);
  });

  it("no imputa nada por un día ausente", () => {
    const c = calcularCostoDia({ sueldoBase: SUELDO, estado: "ausente" });
    expect(c).toEqual({
      sueldoDia: 0,
      sobresueldo: 0,
      leyesSociales: 0,
      total: 0,
    });
  });

  it("no imputa licencia ni vacaciones a la partida", () => {
    // Decisión de diseño explícita: la licencia la paga la entidad previsional
    // y el feriado es costo de la empresa, no de la partida que se ejecuta ese
    // día. Imputarlos distorsionaría el costo unitario de la partida.
    expect(
      calcularCostoDia({ sueldoBase: SUELDO, estado: "licencia" }).total,
    ).toBe(0);
    expect(
      calcularCostoDia({ sueldoBase: SUELDO, estado: "vacaciones" }).total,
    ).toBe(0);
  });

  it("no imputa nada si el sueldo falta o es inválido", () => {
    expect(calcularCostoDia({ sueldoBase: 0, estado: "presente" }).total).toBe(
      0,
    );
    expect(
      calcularCostoDia({ sueldoBase: -100, estado: "presente" }).total,
    ).toBe(0);
  });
});

describe("calcularCostoDia — horas extraordinarias", () => {
  it("paga la hora extra con el recargo del 50% (Art. 32 CT)", () => {
    const c = calcularCostoDia({
      sueldoBase: SUELDO,
      estado: "presente",
      horasExtras: 2,
      fecha: "2026-10-23",
    });
    expect(c.sobresueldo).toBeCloseTo(
      2 * valorHoraOrdinaria(SUELDO, 42) * 1.5,
      6,
    );
  });

  it("las horas extra también cotizan: son imponibles", () => {
    // Si el sobresueldo quedara fuera de la base imponible, el costo de una
    // jornada con extras se subvaloraría justo en la parte más cara.
    const sin = calcularCostoDia({ sueldoBase: SUELDO, estado: "presente" });
    const con = calcularCostoDia({
      sueldoBase: SUELDO,
      estado: "presente",
      horasExtras: 2,
      fecha: "2026-10-23",
    });
    expect(con.leyesSociales).toBeGreaterThan(sin.leyesSociales);
  });

  it("ignora un valor negativo de horas extra en vez de descontar sueldo", () => {
    const c = calcularCostoDia({
      sueldoBase: SUELDO,
      estado: "presente",
      horasExtras: -3,
    });
    expect(c.sobresueldo).toBe(0);
    expect(c.total).toBe(
      calcularCostoDia({ sueldoBase: SUELDO, estado: "presente" }).total,
    );
  });

  it("cero horas extra no agrega sobresueldo", () => {
    expect(
      calcularCostoDia({
        sueldoBase: SUELDO,
        estado: "presente",
        horasExtras: 0,
      }).sobresueldo,
    ).toBe(0);
  });
});

describe("calcularCostoDia — tipo de contrato", () => {
  it("el contrato a plazo fijo cuesta distinto: cambia la tasa de AFC del empleador", () => {
    const indefinido = calcularCostoDia({
      sueldoBase: SUELDO,
      estado: "presente",
      tipoContrato: "indefinido",
    });
    const plazoFijo = calcularCostoDia({
      sueldoBase: SUELDO,
      estado: "presente",
      tipoContrato: "plazo_fijo",
    });
    expect(plazoFijo.leyesSociales).not.toBeCloseTo(
      indefinido.leyesSociales,
      6,
    );
  });

  it("sin tipo de contrato asume indefinido", () => {
    const sin = calcularCostoDia({ sueldoBase: SUELDO, estado: "presente" });
    const con = calcularCostoDia({
      sueldoBase: SUELDO,
      estado: "presente",
      tipoContrato: "indefinido",
    });
    expect(sin.total).toBe(con.total);
  });
});

describe("calcularCostoDia — redondeo", () => {
  it("redondea solo el total, no cada componente", () => {
    // Redondear componente por componente acumularía error al sumar cientos de
    // días de decenas de trabajadores en una misma partida.
    const c = calcularCostoDia({ sueldoBase: 650000, estado: "presente" });
    expect(Number.isInteger(c.total)).toBe(true);
    expect(Number.isInteger(c.sueldoDia)).toBe(false);
  });
});

describe("calcularDeltaImputacion — corregir un registro de asistencia", () => {
  it("misma partida: un solo movimiento por la diferencia", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 20000,
        partidaAnterior: "p1",
        costoNuevo: 25000,
        partidaNueva: "p1",
      }),
    ).toEqual([{ partidaId: "p1", delta: 5000 }]);
  });

  it("una corrección a la baja genera un delta negativo", () => {
    // Sin esto, marcar "presente" y corregir a "ausente" dejaría el costo
    // sumado para siempre y la partida inflada.
    expect(
      calcularDeltaImputacion({
        costoAnterior: 20000,
        partidaAnterior: "p1",
        costoNuevo: 0,
        partidaNueva: "p1",
      }),
    ).toEqual([{ partidaId: "p1", delta: -20000 }]);
  });

  it("si no cambió nada, no genera movimientos", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 20000,
        partidaAnterior: "p1",
        costoNuevo: 20000,
        partidaNueva: "p1",
      }),
    ).toEqual([]);
  });

  it("cambiar de partida revierte en la vieja y aplica en la nueva", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 20000,
        partidaAnterior: "p1",
        costoNuevo: 22000,
        partidaNueva: "p2",
      }),
    ).toEqual([
      { partidaId: "p1", delta: -20000 },
      { partidaId: "p2", delta: 22000 },
    ]);
  });

  it("la reversión y la aplicación se conservan: nada se pierde por el camino", () => {
    const movs = calcularDeltaImputacion({
      costoAnterior: 20000,
      partidaAnterior: "p1",
      costoNuevo: 20000,
      partidaNueva: "p2",
    });
    expect(movs.reduce((s, m) => s + m.delta, 0)).toBe(0);
  });

  it("imputar un día que no tenía partida solo suma en la nueva", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 0,
        partidaAnterior: undefined,
        costoNuevo: 18000,
        partidaNueva: "p2",
      }),
    ).toEqual([{ partidaId: "p2", delta: 18000 }]);
  });

  it("quitar la partida de un día ya imputado solo revierte en la vieja", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 18000,
        partidaAnterior: "p1",
        costoNuevo: 0,
        partidaNueva: undefined,
      }),
    ).toEqual([{ partidaId: "p1", delta: -18000 }]);
  });

  it("un día sin partida antes ni después no toca ninguna", () => {
    expect(
      calcularDeltaImputacion({
        costoAnterior: 0,
        partidaAnterior: undefined,
        costoNuevo: 18000,
        partidaNueva: undefined,
      }),
    ).toEqual([]);
  });
});

describe("calcularCostoDia — regla de cesantía de 11 años (si se conoce el ingreso)", () => {
  const dia = (extra: Record<string, unknown>) =>
    calcularCostoDia({ sueldoBase: SUELDO, estado: "presente", fecha: "2026-10-15", ...extra });
  const sueldoDia = SUELDO / 30;

  it("con 11 años cumplidos el empleador cotiza 0,8 % y no 2,4 %", () => {
    const normal = dia({ fechaIngresoISO: "2020-01-01" });
    const once = dia({ fechaIngresoISO: "2015-10-01" });
    expect(normal.leyesSociales - once.leyesSociales).toBeCloseTo(sueldoDia * 0.016, 6);
  });

  it("límite: 10 años y 11 meses todavía cotiza 2,4 %", () => {
    expect(dia({ fechaIngresoISO: "2015-10-02" }).leyesSociales).toBeCloseTo(dia({}).leyesSociales, 9);
  });

  it("sin fecha de ingreso mantiene la estimación de 2,4 % (limitación documentada)", () => {
    expect(dia({}).leyesSociales).toBeCloseTo(dia({ fechaIngresoISO: "2024-01-01" }).leyesSociales, 9);
  });

  it("plazo fijo no usa la regla aunque tenga muchos años", () => {
    const pf = dia({ tipoContrato: "plazo_fijo", fechaIngresoISO: "2000-01-01" });
    const pfSin = dia({ tipoContrato: "plazo_fijo" });
    expect(pf.leyesSociales).toBeCloseTo(pfSin.leyesSociales, 9);
  });
});
