/**
 * Tests del cálculo de disponible real de obra.
 *
 * Este cálculo decide si un administrador de obra aprueba o no una compra,
 * así que los esperados están escritos a mano, no derivados de la salida del
 * propio código.
 *
 * Criterio clave que estos tests blindan: `costoComprometido` y
 * `costoIncurridoTotal` son DOS momentos distintos del dinero y ambos restan
 * del disponible, pero nunca deben sumarse en un mismo campo (contaría el
 * mismo peso dos veces).
 */

import { describe, it, expect } from "vitest";
import {
  calcularResumenCostos,
  type PartidaCostos,
} from "@/components/finanzas/ResumenDisponibleObra";

describe("calcularResumenCostos", () => {
  it("suma el costo directo como cantidad × precio unitario", () => {
    const partidas: PartidaCostos[] = [
      { cantidad: 10, precioUnitario: 1000 },
      { cantidad: 5, precioUnitario: 2000 },
    ];
    const r = calcularResumenCostos(partidas);
    expect(r.presupuestado).toBe(20_000);
  });

  it("descuenta comprometido Y gastado del disponible", () => {
    const partidas: PartidaCostos[] = [
      {
        cantidad: 100,
        precioUnitario: 1000, // 100.000 presupuestado
        costoComprometido: 30_000,
        costoIncurridoTotal: 20_000,
      },
    ];
    const r = calcularResumenCostos(partidas);
    expect(r.presupuestado).toBe(100_000);
    expect(r.comprometido).toBe(30_000);
    expect(r.gastado).toBe(20_000);
    expect(r.disponible).toBe(50_000);
  });

  it("trata comprometido y gastado como campos independientes (no los duplica)", () => {
    const soloComprometido = calcularResumenCostos([
      { cantidad: 1, precioUnitario: 100_000, costoComprometido: 40_000 },
    ]);
    const soloGastado = calcularResumenCostos([
      { cantidad: 1, precioUnitario: 100_000, costoIncurridoTotal: 40_000 },
    ]);
    // El mismo monto en cualquiera de los dos campos deja el mismo disponible.
    expect(soloComprometido.disponible).toBe(60_000);
    expect(soloGastado.disponible).toBe(60_000);
  });

  it("detecta sobregiro con disponible negativo", () => {
    const r = calcularResumenCostos([
      {
        cantidad: 1,
        precioUnitario: 100_000,
        costoComprometido: 80_000,
        costoIncurridoTotal: 50_000,
      },
    ]);
    expect(r.disponible).toBe(-30_000);
    expect(r.consumidoPct).toBeCloseTo(130, 5);
  });

  it("trata los campos de costo ausentes como 0 (partidas antiguas)", () => {
    const r = calcularResumenCostos([{ cantidad: 4, precioUnitario: 500 }]);
    expect(r.comprometido).toBe(0);
    expect(r.gastado).toBe(0);
    expect(r.disponible).toBe(2000);
  });

  it("agrega correctamente varias partidas", () => {
    const r = calcularResumenCostos([
      { cantidad: 1, precioUnitario: 10_000, costoComprometido: 1_000 },
      { cantidad: 2, precioUnitario: 10_000, costoIncurridoTotal: 4_000 },
      { cantidad: 1, precioUnitario: 5_000, costoComprometido: 500, costoIncurridoTotal: 500 },
    ]);
    expect(r.presupuestado).toBe(35_000);
    expect(r.comprometido).toBe(1_500);
    expect(r.gastado).toBe(4_500);
    expect(r.disponible).toBe(29_000);
  });

  it("no divide por cero cuando no hay presupuesto", () => {
    const r = calcularResumenCostos([]);
    expect(r.presupuestado).toBe(0);
    expect(r.consumidoPct).toBe(0);
    expect(Number.isFinite(r.consumidoPct)).toBe(true);
  });

  it("calcula el porcentaje consumido sobre comprometido + gastado", () => {
    const r = calcularResumenCostos([
      {
        cantidad: 1,
        precioUnitario: 200_000,
        costoComprometido: 50_000,
        costoIncurridoTotal: 120_000,
      },
    ]);
    // (50.000 + 120.000) / 200.000 = 85 %
    expect(r.consumidoPct).toBeCloseTo(85, 5);
  });
});
