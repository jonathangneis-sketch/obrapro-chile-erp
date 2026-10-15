import { describe, expect, it } from "vitest";
import {
  estadoDeSolicitud,
  momentoDeAusencia,
  normalizarAusencia,
  normalizarAusencias,
  normalizarSaldo,
  normalizarSolicitud,
  normalizarSolicitudes,
  textoDias,
  textoEfecto,
} from "../solicitudes";

describe("normalizarSolicitud", () => {
  it("lleva cualquier forma de fecha a yyyy-mm-dd y el estado a minúscula", () => {
    const s = normalizarSolicitud({
      id: "v1",
      fechaInicio: { _seconds: Date.UTC(2026, 10, 2, 15) / 1000, _nanoseconds: 0 },
      fechaFin: "2026-11-13",
      dias: 10,
      estado: "Aprobado",
      creadoEn: "2026-10-01T15:00:00.000Z",
    });
    expect(s).toMatchObject({ fechaInicio: "2026-11-02", fechaFin: "2026-11-13", dias: 10, estado: "aprobado", tipo: "Vacaciones" });
    expect(s?.creadoEn).toBe("2026-10-01T15:00:00.000Z");
  });

  it("no inventa fechas: lo inválido queda en null", () => {
    expect(normalizarSolicitud({ id: "v", fechaInicio: "basura", fechaFin: undefined, creadoEn: "ayer", dias: "x" })).toMatchObject({
      fechaInicio: null,
      fechaFin: null,
      creadoEn: null,
      dias: null,
      estado: "pendiente",
    });
  });

  it("descarta filas sin id y tolera que no sea una lista", () => {
    expect(normalizarSolicitudes([{ id: "a" }, { fechaInicio: "2026-01-01" }, null])).toHaveLength(1);
    expect(normalizarSolicitudes(undefined)).toEqual([]);
  });
});

describe("estadoDeSolicitud", () => {
  it("traduce los estados a palabras de persona, con tono", () => {
    expect(estadoDeSolicitud("pendiente")).toMatchObject({ tono: "pendiente", texto: "En revisión" });
    expect(estadoDeSolicitud("Aprobado")).toMatchObject({ tono: "ok", texto: "Aprobada" });
    expect(estadoDeSolicitud("rechazado")).toMatchObject({ tono: "alerta", texto: "Rechazada" });
    expect(estadoDeSolicitud("anulado")).toMatchObject({ tono: "neutro", texto: "Anulado" });
    expect(estadoDeSolicitud("")).toMatchObject({ tono: "neutro" });
  });
});

describe("normalizarSaldo", () => {
  it("lee el saldo y conserva el «no registrado» como null, nunca como cero", () => {
    expect(normalizarSaldo({ diasDisponibles: 12, saldo: { devengados: 20.5, usados: 8, advertencia: null } })).toEqual({
      disponibles: 12,
      devengados: 20.5,
      usados: 8,
      advertencia: null,
    });
    expect(normalizarSaldo({ diasDisponibles: null, saldo: null })).toBeNull();
    expect(normalizarSaldo({})).toBeNull();
    expect(normalizarSaldo({ diasDisponibles: 0 })?.disponibles).toBe(0);
  });
});

describe("licencias y permisos", () => {
  it("normaliza una ausencia de la API", () => {
    const a = normalizarAusencia({
      id: "a1",
      etiqueta: "Licencia médica",
      categoria: "licencia",
      efecto: "subsidio",
      fechaInicio: "2026-10-05",
      fechaFin: { _seconds: Date.UTC(2026, 9, 9, 15) / 1000, _nanoseconds: 0 },
      dias: 5,
      computo: "corridos",
      folioLicencia: " 99 ",
    });
    expect(a).toMatchObject({ fechaFin: "2026-10-09", folioLicencia: "99", categoria: "licencia", efecto: "subsidio", dias: 5 });
    expect(normalizarAusencias([a, { sin: "id" }, null])).toHaveLength(1);
  });

  it("ubica la ausencia respecto de hoy", () => {
    const a = { fechaInicio: "2026-10-05", fechaFin: "2026-10-09" };
    expect(momentoDeAusencia(a, "2026-10-04")).toBe("proxima");
    expect(momentoDeAusencia(a, "2026-10-05")).toBe("en_curso");
    expect(momentoDeAusencia(a, "2026-10-09")).toBe("en_curso");
    expect(momentoDeAusencia(a, "2026-10-10")).toBe("terminada");
    expect(momentoDeAusencia({ fechaInicio: null, fechaFin: null }, "2026-10-10")).toBe("sin_fechas");
    expect(momentoDeAusencia({ fechaInicio: "2026-10-10", fechaFin: null }, "2026-10-10")).toBe("en_curso");
  });

  it("explica quién paga y cuántos días, sin inventar", () => {
    expect(textoEfecto("subsidio")).toMatch(/entidad de salud/);
    expect(textoEfecto("descuento")).toMatch(/Sin goce/);
    expect(textoEfecto(null)).toBeNull();
    expect(textoDias(1, "corridos")).toBe("1 día corrido");
    expect(textoDias(4, "habiles")).toBe("4 días hábiles");
    expect(textoDias(3, null)).toBe("3 días");
    expect(textoDias(null, "corridos")).toBe("Sin días registrados");
  });
});
