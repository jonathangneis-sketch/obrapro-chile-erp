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

  it("calcula proporcional a 6 meses desde el aniversario (~7.5 días)", () => {
    // Ingreso 15-ene-2024; término 15-jul-2026 → último aniversario 15-ene-2026,
    // ~181 días después → 1.25 * (181/30) ≈ 7.54 días.
    const monto = calcularFeriadoProporcional(
      1_500_000,
      new Date(2024, 0, 15),
      new Date(2026, 6, 15),
    );
    const valorDiario = 1_500_000 / 30;
    const diasEsperados = 1.25 * (181 / 30);
    expect(monto).toBe(Math.round(valorDiario * diasEsperados));
    expect(monto).toBeGreaterThan(0);
  });

  it("retorna 0 para sueldo base cero", () => {
    expect(
      calcularFeriadoProporcional(0, new Date(2024, 0, 1), new Date(2025, 0, 1)),
    ).toBe(0);
  });
});
