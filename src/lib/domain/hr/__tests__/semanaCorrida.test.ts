import { describe, expect, it } from "vitest";
import {
  calcularSemanaCorrida,
  clasificarConceptoSemanaCorrida,
  type InputSemanaCorrida,
} from "../semanaCorrida";

// Octubre 2026: jueves 1. Domingos 4, 11, 18, 25. Sábados 3, 10, 17, 24, 31.
// Festivos nacionales del mes: lunes 12 (Encuentro de Dos Mundos) y sábado 31.
const FESTIVOS_OCT = ["2026-10-12", "2026-10-31"];

const base = (p: Partial<InputSemanaCorrida> = {}): InputSemanaCorrida => ({
  periodo: "2026-10",
  regimen: "mensual_con_variable",
  diasLaborablesSemana: 6,
  festivos: FESTIVOS_OCT,
  calendarioConfirmado: true,
  conceptos: [{ id: "t1", concepto: "Trato hormigón", monto: 1_000_000, afecto: true }],
  ...p,
});

describe("calcularSemanaCorrida — ejemplos manuales (Art. 45 CT, Ord. 6555)", () => {
  it("jornada de 6 días: 4 domingos + 2 festivos, divisor 25", () => {
    // Lunes a sábado: 31 − 4 domingos = 27 días; − 2 festivos (12 y 31) = 25 laborables.
    // Valor día = 1.000.000 ÷ 25 = 40.000; se pagan 4 + 2 = 6 días → 240.000.
    const r = calcularSemanaCorrida(base());
    expect(r.domingos).toBe(4);
    expect(r.festivosLaborables).toBe(2);
    expect(r.divisor).toBe(25);
    expect(r.valorDia).toBe(40_000);
    expect(r.monto).toBe(240_000);
    expect(r.estado).toBe("calculado");
  });

  it("jornada de 5 días: divisor 21 y el festivo del sábado no se paga (queda verificar)", () => {
    // Lunes a viernes: 22 − festivo del 12 = 21. Pagables: 4 domingos + 1 festivo = 5.
    // 840.000 ÷ 21 = 40.000 × 5 = 200.000. El festivo del sábado 31 se avisa.
    const r = calcularSemanaCorrida(
      base({
        diasLaborablesSemana: 5,
        conceptos: [{ id: "t1", concepto: "Trato", monto: 840_000, afecto: true }],
      }),
    );
    expect(r.divisor).toBe(21);
    expect(r.diasPagables).toBe(5);
    expect(r.monto).toBe(200_000);
    expect(r.estado).toBe("verificar");
    expect(r.avisos.join(" ")).toMatch(/sábado de una jornada de 5 días/);
  });

  it("mes sin festivos y jornada de 5 días: 4 domingos, divisor 22 (Ord. 6555: 20 a 23)", () => {
    // Septiembre 2026 sin festivos: 30 días, 4 domingos (6,13,20,27), 4 sábados → 22 laborables.
    const r = calcularSemanaCorrida({
      periodo: "2026-09",
      regimen: "mensual_con_variable",
      diasLaborablesSemana: 5,
      festivos: [],
      calendarioConfirmado: true,
      conceptos: [{ id: "c", concepto: "Comisión", monto: 440_000, afecto: true }],
    });
    expect(r.divisor).toBe(22);
    expect(r.domingos).toBe(4);
    expect(r.monto).toBe(80_000); // 440.000 ÷ 22 = 20.000 × 4
  });

  it("solo por día: suma la remuneración diaria devengada y lo variable", () => {
    // 750.000 de jornales + 250.000 de trato = 1.000.000 → igual al caso de 6 días.
    const r = calcularSemanaCorrida(
      base({
        regimen: "solo_dia",
        remuneracionDiariaDevengada: 750_000,
        conceptos: [{ id: "t", concepto: "Trato", monto: 250_000, afecto: true }],
      }),
    );
    expect(r.baseDevengada).toBe(1_000_000);
    expect(r.monto).toBe(240_000);
  });

  it("mensual fijo: sin derecho", () => {
    const r = calcularSemanaCorrida(base({ regimen: "mensual_fijo" }));
    expect(r.estado).toBe("sin_derecho");
    expect(r.monto).toBe(0);
  });

  it("ingreso a mitad de mes: solo cuenta los días de la relación laboral", () => {
    // Desde el 15-oct, 6 días: domingos 18 y 25 (2), festivo 31 (1) → 3 pagables.
    // Laborables: 17 días − 2 domingos − 1 festivo = 14. 560.000 ÷ 14 = 40.000 × 3 = 120.000.
    const r = calcularSemanaCorrida(
      base({
        desde: "2026-10-15",
        conceptos: [{ id: "t", concepto: "Trato", monto: 560_000, afecto: true }],
      }),
    );
    expect(r.divisor).toBe(14);
    expect(r.diasPagables).toBe(3);
    expect(r.monto).toBe(120_000);
  });

  it("un festivo que cae domingo se cuenta una sola vez", () => {
    const r = calcularSemanaCorrida(
      base({ festivos: ["2026-10-04", "2026-10-12"], conceptos: [{ id: "t", concepto: "Trato", monto: 1_000_000, afecto: true }] }),
    );
    expect(r.domingos).toBe(4);
    expect(r.festivosLaborables).toBe(1);
  });
});

describe("calcularSemanaCorrida — honestidad (verificar en vez de afirmar)", () => {
  it("calendario sin confirmar deja el resultado en verificar, con el cálculo igual", () => {
    const r = calcularSemanaCorrida(base({ calendarioConfirmado: false }));
    expect(r.estado).toBe("verificar");
    expect(r.monto).toBe(240_000);
  });

  it("días no trabajados: verificar (no hay dictamen codificado)", () => {
    const r = calcularSemanaCorrida(base({ diasNoTrabajados: 2 }));
    expect(r.estado).toBe("verificar");
    expect(r.avisos.join(" ")).toMatch(/inasistencias/);
  });

  it("concepto dudoso: fuera de la base, pero se informa el monto si se incluyera", () => {
    const r = calcularSemanaCorrida(
      base({
        conceptos: [
          { id: "t", concepto: "Trato", monto: 1_000_000, afecto: true },
          { id: "b", concepto: "Bono puntualidad", monto: 250_000, afecto: "verificar" },
          { id: "g", concepto: "Gratificación", monto: 300_000, afecto: false },
        ],
      }),
    );
    expect(r.monto).toBe(240_000);
    expect(r.montoSiSeIncluyenDudosos).toBe(300_000); // 1.250.000 ÷ 25 × 6
    expect(r.conceptosAVerificar).toEqual(["Bono puntualidad"]);
    expect(r.conceptosExcluidos).toEqual(["Gratificación"]);
    expect(r.estado).toBe("verificar");
  });

  it("período inválido o fuera de la relación laboral no inventa un monto", () => {
    expect(calcularSemanaCorrida(base({ periodo: "2026-13" })).monto).toBe(0);
    expect(calcularSemanaCorrida(base({ periodo: "2026-13" })).estado).toBe("verificar");
    const fuera = calcularSemanaCorrida(base({ hasta: "2026-09-30" }));
    expect(fuera.estado).toBe("sin_derecho");
    expect(fuera.monto).toBe(0);
  });
});

describe("calcularSemanaCorrida — invariantes", () => {
  it("es monótona en la base y nunca negativa; ignora montos negativos o NaN", () => {
    const m = (monto: number) =>
      calcularSemanaCorrida(base({ conceptos: [{ id: "t", concepto: "Trato", monto, afecto: true }] })).monto;
    expect(m(0)).toBe(0);
    expect(m(500_000)).toBeLessThanOrEqual(m(1_000_000));
    expect(m(1_000_000)).toBeLessThanOrEqual(m(2_000_000));
    expect(m(-5)).toBe(0);
    expect(m(Number.NaN)).toBe(0);
  });

  it("redondea una sola vez al peso entero", () => {
    // 1.000.001 × 6 ÷ 25 = 240.000,24 → 240.000
    const r = calcularSemanaCorrida(
      base({ conceptos: [{ id: "t", concepto: "Trato", monto: 1_000_001, afecto: true }] }),
    );
    expect(Number.isInteger(r.monto)).toBe(true);
    expect(r.monto).toBe(240_000);
  });

  it("es determinista y no modifica la entrada", () => {
    const entrada = base();
    const copia = JSON.stringify(entrada);
    expect(calcularSemanaCorrida(entrada)).toEqual(calcularSemanaCorrida(entrada));
    expect(JSON.stringify(entrada)).toBe(copia);
  });
});

describe("clasificarConceptoSemanaCorrida", () => {
  it.each([
    ["Trato hormigón", true],
    ["Bono de producción", true],
    ["Comisión de ventas", true],
    ["Gratificación legal", false],
    ["Aguinaldo de Navidad", false],
    ["Bonificación especial", false],
    ["Asignación de colación", false],
    ["Movilización", false],
    ["Bono término de obra", false],
    ["Bono puntualidad", "verificar"],
    ["Horas extra", "verificar"],
  ])("%s → %s", (concepto, esperado) => {
    expect(clasificarConceptoSemanaCorrida(concepto)).toBe(esperado);
  });
});
