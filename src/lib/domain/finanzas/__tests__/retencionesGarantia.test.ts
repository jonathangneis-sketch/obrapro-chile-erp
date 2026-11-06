import { describe, expect, it } from "vitest";
import {
  puedeRegistrarDevolucionRetencion,
  resumenRetencionesGarantia,
  validarFechaDevolucion,
} from "../retencionesGarantia";

describe("resumenRetencionesGarantia", () => {
  it("suma retenido, devuelto y pendiente sin mezclar EDP sin retención", () => {
    const r = resumenRetencionesGarantia([
      { montoRetencionGarantia: 500_000 },
      { montoRetencionGarantia: 300_000, retencionDevuelta: true },
      { montoRetencionGarantia: 0 },
      { montoRetencionGarantia: null },
      { montoRetencionGarantia: 120_000 },
    ]);

    expect(r).toEqual({
      totalRetenido: 920_000,
      totalDevuelto: 300_000,
      saldoPendiente: 620_000,
      documentosConRetencion: 3,
      documentosPendientes: 2,
    });
  });

  it("ignora montos negativos o no finitos", () => {
    const r = resumenRetencionesGarantia([
      { montoRetencionGarantia: -10_000 },
      { montoRetencionGarantia: Number.NaN },
      { montoRetencionGarantia: Number.POSITIVE_INFINITY },
    ]);

    expect(r.totalRetenido).toBe(0);
    expect(r.documentosConRetencion).toBe(0);
  });

  it("sin EDP devuelve todo en cero", () => {
    expect(resumenRetencionesGarantia([])).toEqual({
      totalRetenido: 0,
      totalDevuelto: 0,
      saldoPendiente: 0,
      documentosConRetencion: 0,
      documentosPendientes: 0,
    });
  });
});

describe("puedeRegistrarDevolucionRetencion", () => {
  it("solo permite un EDP facturado, con retención y no devuelta", () => {
    expect(
      puedeRegistrarDevolucionRetencion({
        facturado: true,
        montoRetencionGarantia: 500_000,
      }),
    ).toBe(true);
  });

  it("rechaza EDP no facturado", () => {
    expect(
      puedeRegistrarDevolucionRetencion({
        facturado: false,
        montoRetencionGarantia: 500_000,
      }),
    ).toBe(false);
  });

  it("rechaza un EDP sin retención", () => {
    expect(
      puedeRegistrarDevolucionRetencion({
        facturado: true,
        montoRetencionGarantia: 0,
      }),
    ).toBe(false);
  });

  it("rechaza una retención ya devuelta", () => {
    expect(
      puedeRegistrarDevolucionRetencion({
        facturado: true,
        montoRetencionGarantia: 500_000,
        retencionDevuelta: true,
      }),
    ).toBe(false);
  });
});

describe("validarFechaDevolucion", () => {
  it("acepta una fecha ISO real", () => {
    expect(validarFechaDevolucion("2026-11-02")).toBe(true);
    expect(validarFechaDevolucion("2028-02-29")).toBe(true);
  });

  it("rechaza formatos y días inexistentes", () => {
    expect(validarFechaDevolucion("02-11-2026")).toBe(false);
    expect(validarFechaDevolucion("2026-2-1")).toBe(false);
    expect(validarFechaDevolucion("2026-02-31")).toBe(false);
    expect(validarFechaDevolucion("2027-02-29")).toBe(false);
    expect(validarFechaDevolucion("")).toBe(false);
  });
});
