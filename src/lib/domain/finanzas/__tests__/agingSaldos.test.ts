import { describe, expect, it } from "vitest";
import { calcularAgingSaldos, TRAMOS_AGING } from "../agingSaldos";

const HOY = new Date(2026, 10, 2); // 2-nov-2026, hora local

function isoLocal(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** Documento cuyo vencimiento cae `offset` días respecto de HOY (negativo = pasado). */
function conVencimiento(offset: number, monto = 1_000) {
  const fecha = new Date(HOY);
  fecha.setDate(fecha.getDate() + offset);
  return { monto, fechaVencimiento: isoLocal(fecha) };
}

describe("calcularAgingSaldos", () => {
  it("clasifica los límites exactos de cada tramo", () => {
    const resumen = calcularAgingSaldos(
      [
        conVencimiento(1), // aún no vence
        conVencimiento(0), // vence hoy
        conVencimiento(-1),
        conVencimiento(-30),
        conVencimiento(-31),
        conVencimiento(-60),
        conVencimiento(-61),
        conVencimiento(-90),
        conVencimiento(-91),
      ],
      HOY,
    );

    expect(resumen.tramos.map((t) => t.cantidad)).toEqual([2, 2, 2, 2, 1]);
    expect(resumen.tramos.map((t) => t.monto)).toEqual([
      2_000, 2_000, 2_000, 2_000, 1_000,
    ]);
    expect(resumen.total).toBe(9_000);
    expect(resumen.montoVencido).toBe(7_000);
    expect(resumen.porcentajeVencido).toBe(77.8);
  });

  it("deriva el vencimiento desde la emisión cuando no hay uno explícito", () => {
    // Emitido el 3-oct + 30 días = 2-nov (hoy): corriente, no vencido.
    const alDia = calcularAgingSaldos(
      [{ monto: 5_000, fechaEmision: "2026-10-03" }],
      HOY,
    );
    expect(alDia.tramos[0].monto).toBe(5_000);
    expect(alDia.montoVencido).toBe(0);

    // Emitido el 30-sep + 30 días = 30-oct: 3 días de mora.
    const atrasado = calcularAgingSaldos(
      [{ monto: 5_000, fechaEmision: "2026-09-30" }],
      HOY,
    );
    expect(atrasado.tramos[1].cantidad).toBe(1);
    expect(atrasado.tramos[1].monto).toBe(5_000);
  });

  it("respeta el vencimiento explícito por sobre la emisión", () => {
    const resumen = calcularAgingSaldos(
      [
        {
          monto: 1_000,
          fechaEmision: "2026-01-01",
          fechaVencimiento: "2026-11-30",
        },
      ],
      HOY,
    );
    expect(resumen.tramos[0].cantidad).toBe(1);
    expect(resumen.montoVencido).toBe(0);
  });

  it("acepta un plazo pactado distinto del legal", () => {
    // Emisión 3-oct + 10 días = 13-oct: 20 días de mora al 2-nov.
    const resumen = calcularAgingSaldos(
      [{ monto: 2_000, fechaEmision: "2026-10-03" }],
      HOY,
      10,
    );
    expect(resumen.tramos[1].monto).toBe(2_000);
  });

  it("deja en sinFecha los documentos sin fecha válida, sin perder el monto", () => {
    const resumen = calcularAgingSaldos(
      [
        { monto: 1_000, fechaVencimiento: "2026-02-31" }, // día inexistente
        { monto: 2_000, fechaVencimiento: "" },
        { monto: 3_000 },
        conVencimiento(-5, 4_000),
      ],
      HOY,
    );

    expect(resumen.sinFecha).toEqual({ cantidad: 3, monto: 6_000 });
    expect(resumen.total).toBe(10_000);
    expect(resumen.cantidad).toBe(4);
    const sumaTramos = resumen.tramos.reduce((s, t) => s + t.monto, 0);
    expect(sumaTramos + resumen.sinFecha.monto).toBe(resumen.total);
  });

  it("ignora montos cero, negativos o no finitos", () => {
    const resumen = calcularAgingSaldos(
      [
        { monto: 0, fechaEmision: "2026-01-01" },
        { monto: -50_000, fechaEmision: "2026-01-01" },
        { monto: Number.NaN, fechaEmision: "2026-01-01" },
        { monto: Number.POSITIVE_INFINITY, fechaEmision: "2026-01-01" },
      ],
      HOY,
    );

    expect(resumen.total).toBe(0);
    expect(resumen.cantidad).toBe(0);
    expect(resumen.sinFecha.cantidad).toBe(0);
  });

  it("sin documentos devuelve los cinco tramos en cero", () => {
    const resumen = calcularAgingSaldos([], HOY);
    expect(resumen.tramos.map((t) => t.tramo)).toEqual([...TRAMOS_AGING]);
    expect(resumen.tramos.every((t) => t.cantidad === 0 && t.monto === 0)).toBe(
      true,
    );
    expect(resumen.porcentajeVencido).toBe(0);
  });
});
