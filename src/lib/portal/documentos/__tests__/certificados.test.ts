import { describe, expect, it } from "vitest";
import { antiguedadTexto, numeroCertificado, partesEnChile, validarRangoCotizaciones } from "../certificados";

describe("antiguedadTexto", () => {
  const hoy = new Date("2026-10-15T15:00:00.000Z");

  it("cuenta meses completos, sin redondear hacia arriba", () => {
    expect(antiguedadTexto("2026-10-01", hoy)).toBe("menos de 1 mes");
    expect(antiguedadTexto("2026-09-20", hoy)).toBe("menos de 1 mes");
    expect(antiguedadTexto("2026-09-15", hoy)).toBe("1 mes");
    expect(antiguedadTexto("2026-05-10", hoy)).toBe("5 meses");
    expect(antiguedadTexto("2025-10-15", hoy)).toBe("1 año");
    expect(antiguedadTexto("2024-07-30", hoy)).toBe("2 años y 2 meses");
    expect(antiguedadTexto("2024-10-14", hoy)).toBe("2 años");
  });

  it("acepta un Timestamp de Firestore serializado y no inventa nada si la fecha no sirve", () => {
    expect(antiguedadTexto({ _seconds: Date.parse("2025-10-15T12:00:00Z") / 1000, _nanoseconds: 0 }, hoy)).toBe("1 año");
    expect(antiguedadTexto(undefined, hoy)).toBe("—");
    expect(antiguedadTexto("basura", hoy)).toBe("—");
    // Ingreso en el futuro: no es una antigüedad.
    expect(antiguedadTexto("2027-01-01", hoy)).toBe("—");
  });
});

describe("partesEnChile y numeroCertificado", () => {
  it("usa la hora de Chile aunque el servidor corra en UTC", () => {
    // 2026-10-15 23:30 UTC = 20:30 en Chile (UTC-3 en horario de verano).
    const p = partesEnChile("2026-10-15T23:30:00.000Z");
    expect(p).toMatchObject({ anio: 2026, mes: 10, dia: 15, hora: 20, minuto: 30 });
    // Pasada la medianoche UTC sigue siendo el mismo día en Chile.
    expect(partesEnChile("2026-10-16T01:05:00.000Z")).toMatchObject({ dia: 15, hora: 22, minuto: 5 });
  });

  it("arma un número de referencia legible", () => {
    expect(numeroCertificado("2026-10-15T23:30:00.000Z")).toBe("CERT-20261015-2030");
    expect(numeroCertificado("basura")).toBe("CERT");
  });
});

describe("validarRangoCotizaciones", () => {
  it("acepta un rango válido", () => {
    expect(validarRangoCotizaciones("2026-01", "2026-09")).toEqual({ ok: true, desde: "2026-01", hasta: "2026-09" });
    expect(validarRangoCotizaciones("2026-09", "2026-09").ok).toBe(true);
  });

  it("rechaza rangos faltantes, mal escritos, invertidos o de más de 5 años", () => {
    expect(validarRangoCotizaciones(null, "2026-09").ok).toBe(false);
    expect(validarRangoCotizaciones("2026-1", "2026-09").ok).toBe(false);
    expect(validarRangoCotizaciones("2026-13", "2026-14").ok).toBe(false);
    expect(validarRangoCotizaciones("'; drop", "2026-09").ok).toBe(false);
    const invertido = validarRangoCotizaciones("2026-09", "2026-01");
    expect(invertido.ok).toBe(false);
    expect(validarRangoCotizaciones("2021-01", "2026-01").ok).toBe(false); // 61 meses
    expect(validarRangoCotizaciones("2021-02", "2026-01").ok).toBe(true); // 60 meses
  });
});
