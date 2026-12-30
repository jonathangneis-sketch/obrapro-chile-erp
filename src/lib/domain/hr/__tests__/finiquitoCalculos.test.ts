/**
 * Tests — Cálculos de finiquito (Art. 161/163/172/73 CT).
 * Casos calculados a mano contra la normativa (ver finiquitoCalculos.ts).
 */
import { describe, it, expect } from "vitest";
import {
  calcularAniosServicioIndemnizables,
  calcularBaseIndemnizatoria,
  calcularIndemnizacionAniosServicio,
  calcularIndemnizacionAvisoPrevio,
  calcularFeriadoProporcional,
  diasHabilesFeriadoADiasCorridos,
  esDiaHabilParaFeriado,
  calcularFiniquitoSugerido,
  causalSugeridaPorContrato,
  diasHabilesFeriadoProporcional,
} from "../finiquitoCalculos";

describe("calcularAniosServicioIndemnizables (Art. 163 CT)", () => {
  it("cuenta años completos exactos", () => {
    // 3 años exactos, sin fracción.
    expect(
      calcularAniosServicioIndemnizables(
        new Date(2020, 0, 15),
        new Date(2023, 0, 15),
      ),
    ).toBe(3);
  });

  it("suma 1 año si la fracción final supera 6 meses", () => {
    // 3 años + 8 meses → redondea a 4.
    expect(
      calcularAniosServicioIndemnizables(
        new Date(2020, 0, 15),
        new Date(2023, 8, 15),
      ),
    ).toBe(4);
  });

  it("suma 1 año con fracción de 6 meses y días (Art. 163: superior a seis meses)", () => {
    // Regresión: 3 años, 6 meses y 19 días. Antes devolvía 3 porque comparaba
    // solo meses enteros, y el trabajador perdía un año entero de indemnización.
    expect(
      calcularAniosServicioIndemnizables(new Date(2022, 0, 1), new Date(2025, 6, 20)),
    ).toBe(4);
  });

  it("6 meses EXACTOS no suman año (la fracción debe ser superior)", () => {
    expect(
      calcularAniosServicioIndemnizables(new Date(2022, 0, 1), new Date(2025, 6, 1)),
    ).toBe(3);
  });

  it("NO suma si la fracción final es de 6 meses o menos", () => {
    // 3 años + 5 meses → se queda en 3.
    expect(
      calcularAniosServicioIndemnizables(
        new Date(2020, 0, 15),
        new Date(2023, 5, 15),
      ),
    ).toBe(3);
  });

  it("topa en 11 años aunque haya trabajado más tiempo", () => {
    expect(
      calcularAniosServicioIndemnizables(
        new Date(2000, 0, 1),
        new Date(2026, 0, 1),
      ),
    ).toBe(11);
  });

  it("retorna 0 si la fecha de término es anterior o igual al ingreso", () => {
    expect(
      calcularAniosServicioIndemnizables(new Date(2024, 0, 1), new Date(2023, 0, 1)),
    ).toBe(0);
  });
});

describe("calcularBaseIndemnizatoria (Art. 172 CT, tope 90 UF)", () => {
  const valorUF = 71_506;

  it("no capa una remuneración bajo el tope", () => {
    expect(calcularBaseIndemnizatoria(2_000_000, valorUF)).toBe(2_000_000);
  });

  it("capa una remuneración sobre 90 UF", () => {
    const topeClp = 90 * valorUF;
    expect(calcularBaseIndemnizatoria(10_000_000, valorUF)).toBe(topeClp);
  });

  it("sin valorUF, retorna la remuneración sin tope (degradación explícita)", () => {
    expect(calcularBaseIndemnizatoria(10_000_000, null)).toBe(10_000_000);
  });
});

describe("calcularIndemnizacionAniosServicio", () => {
  const valorUF = 71_506;

  it("multiplica base topada × años, redondeado", () => {
    // 5 años, sueldo bajo el tope.
    const monto = calcularIndemnizacionAniosServicio(
      1_500_000,
      new Date(2019, 0, 1),
      new Date(2024, 0, 1),
      valorUF,
    );
    expect(monto).toBe(1_500_000 * 5);
  });

  it("aplica el tope de 90 UF a la base antes de multiplicar por años", () => {
    const topeClp = 90 * valorUF;
    const monto = calcularIndemnizacionAniosServicio(
      10_000_000,
      new Date(2019, 0, 1),
      new Date(2024, 0, 1),
      valorUF,
    );
    expect(monto).toBe(Math.round(topeClp * 5));
  });
});

describe("calcularIndemnizacionAvisoPrevio", () => {
  it("equivale a un mes de la base indemnizatoria", () => {
    expect(calcularIndemnizacionAvisoPrevio(1_200_000, 71_506)).toBe(1_200_000);
  });

  it("aplica el tope de 90 UF", () => {
    const valorUF = 71_506;
    expect(calcularIndemnizacionAvisoPrevio(10_000_000, valorUF)).toBe(
      Math.round(90 * valorUF),
    );
  });
});

describe("calcularFeriadoProporcional (Art. 73 CT, simplificado)", () => {
  it("retorna 0 si no ha pasado tiempo desde el aniversario", () => {
    const ingreso = new Date(2024, 0, 15);
    expect(calcularFeriadoProporcional(1_500_000, ingreso, ingreso)).toBe(0);
  });

  it("calcula proporcional a 6 meses y lo paga en días corridos, no hábiles", () => {
    // Ingreso 15-ene-2024; término 15-jul-2026 → último aniversario 15-ene-2026,
    // ~181 días después → 1.25 * (181/30) ≈ 7.54 días HÁBILES. Contados en el
    // calendario desde el día siguiente al término abarcan un fin de semana,
    // así que se pagan más días corridos (criterio DT, Art. 73 CT).
    const termino = new Date(2026, 6, 15);
    const monto = calcularFeriadoProporcional(1_500_000, new Date(2024, 0, 15), termino);
    const valorDiario = 1_500_000 / 30;
    const diasHabiles = 1.25 * (181 / 30);
    const diasCorridos = diasHabilesFeriadoADiasCorridos(diasHabiles, termino);

    expect(diasCorridos).toBeGreaterThan(diasHabiles);
    expect(monto).toBe(Math.round(valorDiario * diasCorridos));
    // Regresión: antes se pagaban los hábiles como si fueran corridos y el
    // trabajador quedaba ~$100.000 abajo en este mismo caso.
    expect(monto).toBeGreaterThan(Math.round(valorDiario * diasHabiles));
  });

  it("el sábado es inhábil para el feriado (Art. 69 CT)", () => {
    expect(esDiaHabilParaFeriado(new Date(2026, 6, 18))).toBe(false); // sábado
    expect(esDiaHabilParaFeriado(new Date(2026, 6, 19))).toBe(false); // domingo
    expect(esDiaHabilParaFeriado(new Date(2026, 6, 20))).toBe(true); // lunes
  });

  it("los festivos informados alargan los días corridos a pagar", () => {
    const termino = new Date(2026, 6, 15);
    const sinFestivos = diasHabilesFeriadoADiasCorridos(5, termino);
    const conFestivo = diasHabilesFeriadoADiasCorridos(5, termino, (f) =>
      f.getMonth() === 6 && f.getDate() === 16);
    expect(conFestivo).toBe(sinFestivos + 1);
  });

  it("retorna 0 para sueldo base cero", () => {
    expect(
      calcularFeriadoProporcional(0, new Date(2024, 0, 1), new Date(2025, 0, 1)),
    ).toBe(0);
  });
});

describe("calcularFiniquitoSugerido — base del Art. 172 y aviso previo", () => {
  const comun = {
    sueldoBase: 1_000_000,
    fechaIngreso: new Date(2020, 0, 15),
    fechaTermino: new Date(2026, 6, 15),
    causal: "161" as const,
    valorUF: 41_000,
  };

  it("declara cuando cayó al sueldo base por falta de la remuneración del Art. 172", () => {
    const r = calcularFiniquitoSugerido(comun);
    expect(r.baseUsada).toBe("solo_sueldo_base");
  });

  it("usa la remuneración del Art. 172 cuando se informa, y da un monto mayor", () => {
    const soloBase = calcularFiniquitoSugerido(comun);
    const conArt172 = calcularFiniquitoSugerido({ ...comun, remuneracionMensualArt172: 1_300_000 });
    expect(conArt172.baseUsada).toBe("art172");
    expect(conArt172.indemnizacion).toBeGreaterThan(soloBase.indemnizacion);
  });

  it("no cobra aviso previo sustitutivo si el aviso sí se dio", () => {
    const sinAviso = calcularFiniquitoSugerido(comun);
    const conAviso = calcularFiniquitoSugerido({ ...comun, avisoPrevioOtorgado: true });
    expect(sinAviso.aviso).toBeGreaterThan(0);
    expect(conAviso.aviso).toBe(0);
    expect(conAviso.total).toBeLessThan(sinAviso.total);
  });

  it("sin derecho a indemnización (renuncia) solo paga feriado proporcional", () => {
    const r = calcularFiniquitoSugerido({ ...comun, causal: "159_2" });
    expect(r.tieneDerechoIndemnizacion).toBe(false);
    expect(r.indemnizacion).toBe(0);
    expect(r.aviso).toBe(0);
    expect(r.total).toBe(r.feriado);
  });
});


describe("causalSugeridaPorContrato", () => {
  it("sugiere solo cuando el tipo de contrato lo determina", () => {
    expect(causalSugeridaPorContrato("por_faena")).toBe("159_5");
    expect(causalSugeridaPorContrato("plazo_fijo")).toBe("159_4");
  });
  it("indefinido, subcontrato o sin dato: no hay causal por defecto (hay que elegirla)", () => {
    expect(causalSugeridaPorContrato("indefinido")).toBeUndefined();
    expect(causalSugeridaPorContrato("subcontrato")).toBeUndefined();
    expect(causalSugeridaPorContrato(undefined)).toBeUndefined();
  });
});

describe("calcularFiniquitoSugerido — feriado pendiente + proporcional en un solo período", () => {
  // Término viernes 17-jul-2026. Ingreso 30-may-2025 → último aniversario
  // 30-may-2026, 48 días antes → 1,25 × 48/30 = 2 días hábiles proporcionales.
  const termino = new Date(2026, 6, 17);
  const comun = {
    sueldoBase: 900_000,
    fechaIngreso: new Date(2025, 4, 30),
    fechaTermino: termino,
    causal: "159_2" as const,
    valorUF: 41_000,
  };

  it("2 pendientes + 2 proporcionales desde un viernes son 6 días corridos, no 8", () => {
    expect(termino.getDay()).toBe(5);
    expect(diasHabilesFeriadoProporcional(comun.fechaIngreso, termino)).toBeCloseTo(2, 10);
    // Sáb, dom, lun, mar, mié, jue: 4 hábiles consecutivos ocupan 6 corridos.
    expect(diasHabilesFeriadoADiasCorridos(4, termino)).toBe(6);

    const r = calcularFiniquitoSugerido({ ...comun, diasFeriadoPendientes: 2 });
    const valorDiario = 900_000 / 30;
    expect(r.feriado).toBe(Math.round(valorDiario * 6)); // 180.000
    // Regresión: antes cada concepto se convertía por separado (4 + 4 = 8 días).
    expect(r.feriado).toBeLessThan(Math.round(valorDiario * 8));
    expect(r.total).toBe(r.feriado);
  });

  it("sin pendientes coincide con el feriado proporcional solo", () => {
    const r = calcularFiniquitoSugerido(comun);
    expect(r.feriado).toBe(calcularFeriadoProporcional(900_000, comun.fechaIngreso, termino));
  });
});
