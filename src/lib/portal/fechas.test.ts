import { describe, expect, it } from "vitest";
import { aFecha, claveDia, fechaCorta, fechaLarga, hora, periodoLargo } from "./fechas";

describe("aFecha", () => {
  it("entiende milisegundos, segundos y números en texto", () => {
    expect(aFecha(1760450400000)?.toISOString()).toBe("2025-10-14T14:00:00.000Z");
    expect(aFecha(1760450400)?.toISOString()).toBe("2025-10-14T14:00:00.000Z");
    expect(aFecha("1760450400000")?.toISOString()).toBe("2025-10-14T14:00:00.000Z");
  });

  it("entiende Timestamp serializado del Admin SDK y del cliente", () => {
    expect(aFecha({ _seconds: 1760450400, _nanoseconds: 0 })?.toISOString()).toBe("2025-10-14T14:00:00.000Z");
    expect(aFecha({ seconds: 1760450400, nanoseconds: 500_000_000 })?.toISOString()).toBe("2025-10-14T14:00:00.500Z");
    expect(aFecha({ toDate: () => new Date("2025-10-14T14:00:00Z") })?.toISOString()).toBe("2025-10-14T14:00:00.000Z");
  });

  it("una fecha sin hora no se corre al día anterior", () => {
    expect(fechaCorta("2026-11-16")).toBe("16-11-2026");
    expect(claveDia("2026-11-16")).toBe("2026-11-16");
  });

  it("devuelve null en vez de Invalid Date", () => {
    for (const v of [null, undefined, "", "no es fecha", {}, { _seconds: "x" }, Number.NaN, 0, -5]) {
      expect(aFecha(v)).toBeNull();
    }
    expect(fechaCorta("basura")).toBe("—");
    expect(hora(undefined, "sin hora")).toBe("sin hora");
  });
});

describe("formatos", () => {
  it("usa la hora de Chile", () => {
    // 2026-10-14 03:30 UTC = 14-10-2026 00:30 en Chile (UTC-3 en verano)… o 23:30 del 13 en invierno.
    expect(claveDia("2026-07-14T03:30:00Z")).toBe("2026-07-13");
    expect(hora("2026-07-14T12:05:00Z")).toBe("08:05");
  });

  it("escribe fechas y periodos en castellano", () => {
    expect(fechaLarga("2026-10-14")).toBe("14 de octubre de 2026");
    expect(periodoLargo("2026-09")).toBe("septiembre de 2026");
    expect(periodoLargo("sep")).toBe("—");
  });
});
