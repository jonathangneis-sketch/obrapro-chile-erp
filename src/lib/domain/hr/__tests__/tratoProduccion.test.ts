/**
 * Tests — Producción de trabajo a trato (Art. 42 a) / 44 CT).
 * Casos calculados a mano; ver el porqué de cada regla en tratoProduccion.ts.
 */
import { describe, it, expect } from "vitest";
import {
  calcularProduccionTrato,
  estadoSegunAvance,
  tratoEsCalculable,
} from "../tratoProduccion";

describe("calcularProduccionTrato", () => {
  it("calcula monto ganado = precio unitario × cantidad ejecutada", () => {
    // 120 m2 pactados a $8.500/m2 → $1.020.000. Ejecutados 45 m2 → $382.500.
    const r = calcularProduccionTrato({
      precioUnitarioPactado: 8500,
      cantidadPactada: 120,
      cantidadEjecutada: 45,
    });
    expect(r.montoPactado).toBe(1_020_000);
    expect(r.montoGanado).toBe(382_500);
    expect(r.saldoPorGanar).toBe(637_500);
    expect(r.avanceFisico).toBe(37.5);
    expect(r.cantidadExcedente).toBe(0);
  });

  it("al 100% de ejecución el monto ganado iguala al pactado", () => {
    const r = calcularProduccionTrato({
      precioUnitarioPactado: 8500,
      cantidadPactada: 120,
      cantidadEjecutada: 120,
    });
    expect(r.montoGanado).toBe(r.montoPactado);
    expect(r.saldoPorGanar).toBe(0);
    expect(r.avanceFisico).toBe(100);
  });

  it("no paga la sobre-ejecución: la separa como excedente", () => {
    // 130 ejecutados sobre 120 pactados: se pagan 120, y 10 quedan visibles
    // como excedente pendiente de anexo (aumento de obra).
    const r = calcularProduccionTrato({
      precioUnitarioPactado: 8500,
      cantidadPactada: 120,
      cantidadEjecutada: 130,
    });
    expect(r.cantidadPagable).toBe(120);
    expect(r.cantidadExcedente).toBe(10);
    expect(r.montoGanado).toBe(1_020_000);
    expect(r.avanceFisico).toBe(100);
  });

  it("montoGanado + saldoPorGanar cuadra exactamente con montoPactado", () => {
    // Precio con decimales: el redondeo no debe descuadrar la suma en pantalla.
    const r = calcularProduccionTrato({
      precioUnitarioPactado: 3333.33,
      cantidadPactada: 7,
      cantidadEjecutada: 3,
    });
    expect(r.montoGanado + r.saldoPorGanar).toBe(r.montoPactado);
  });

  it("redondea el avance a 2 decimales", () => {
    const r = calcularProduccionTrato({
      precioUnitarioPactado: 1000,
      cantidadPactada: 3,
      cantidadEjecutada: 1,
    });
    expect(r.avanceFisico).toBe(33.33);
  });

  it("trata la cantidad ejecutada negativa como cero", () => {
    const r = calcularProduccionTrato({
      precioUnitarioPactado: 1000,
      cantidadPactada: 10,
      cantidadEjecutada: -5,
    });
    expect(r.montoGanado).toBe(0);
    expect(r.avanceFisico).toBe(0);
  });

  it("devuelve ceros (nunca NaN) si el trato no tiene base de cálculo", () => {
    const sinPrecio = calcularProduccionTrato({
      precioUnitarioPactado: 0,
      cantidadPactada: 10,
      cantidadEjecutada: 5,
    });
    const sinCantidad = calcularProduccionTrato({
      precioUnitarioPactado: 1000,
      cantidadPactada: 0,
      cantidadEjecutada: 5,
    });
    for (const r of [sinPrecio, sinCantidad]) {
      expect(Number.isNaN(r.montoGanado)).toBe(false);
      expect(r.montoGanado).toBe(0);
      expect(r.avanceFisico).toBe(0);
    }
  });

  it("no produce NaN con cantidad ejecutada no numérica", () => {
    const r = calcularProduccionTrato({
      precioUnitarioPactado: 1000,
      cantidadPactada: 10,
      cantidadEjecutada: Number.NaN,
    });
    expect(r.montoGanado).toBe(0);
  });
});

describe("tratoEsCalculable", () => {
  it("es falso para tratos legados sin precio ni cantidad pactada", () => {
    expect(tratoEsCalculable({})).toBe(false);
    expect(
      tratoEsCalculable({ precioUnitarioPactado: 5000, cantidadPactada: 0 }),
    ).toBe(false);
  });

  it("es verdadero con precio y cantidad pactada positivos", () => {
    expect(
      tratoEsCalculable({ precioUnitarioPactado: 5000, cantidadPactada: 12 }),
    ).toBe(true);
  });
});

describe("estadoSegunAvance", () => {
  const ESTADOS = {
    enEjecucion: "En Ejecución",
    finalizado: "Finalizado",
    suspendido: "Suspendido",
  } as const;

  it("finaliza al llegar al 100%", () => {
    expect(estadoSegunAvance("En Ejecución", 100, ESTADOS)).toBe("Finalizado");
  });

  it("mantiene en ejecución bajo el 100%", () => {
    expect(estadoSegunAvance("Finalizado", 80, ESTADOS)).toBe("En Ejecución");
  });

  it("un trato suspendido NO se reactiva solo por registrar avance", () => {
    expect(estadoSegunAvance("Suspendido", 100, ESTADOS)).toBe("Suspendido");
    expect(estadoSegunAvance("Suspendido", 40, ESTADOS)).toBe("Suspendido");
  });
});
