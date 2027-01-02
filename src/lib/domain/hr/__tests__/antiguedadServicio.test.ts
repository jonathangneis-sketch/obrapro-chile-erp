import { describe, it, expect } from "vitest";
import {
  ANIOS_MAX_COTIZACION_CUENTA_CESANTIA,
  VERIFICAR_CESANTIA_11_ANIOS_MES_DEL_ANIVERSARIO,
  aniosCompletosEntre,
  antiguedadAniosAlPeriodo,
  evaluarCesantiaOnceAnios,
  fechaIngresoISODeTimestamp,
  primerDiaDelPeriodo,
  ultimoDiaDelPeriodo,
} from "../antiguedadServicio";

describe("aniosCompletosEntre", () => {
  it("cuenta años cumplidos, no años de calendario", () => {
    expect(aniosCompletosEntre("2015-06-15", "2026-06-14")).toBe(10);
    expect(aniosCompletosEntre("2015-06-15", "2026-06-15")).toBe(11);
    expect(aniosCompletosEntre("2015-06-15", "2026-06-16")).toBe(11);
    expect(aniosCompletosEntre("2015-06-15", "2026-05-31")).toBe(10);
    expect(aniosCompletosEntre("2015-06-15", "2026-07-01")).toBe(11);
  });

  it("ingreso el 1 de enero: cumple el 1 de enero", () => {
    expect(aniosCompletosEntre("2015-01-01", "2025-12-31")).toBe(10);
    expect(aniosCompletosEntre("2015-01-01", "2026-01-01")).toBe(11);
  });

  it("ingreso un 29 de febrero: en años no bisiestos el aniversario es el 28 de febrero", () => {
    expect(aniosCompletosEntre("2016-02-29", "2027-02-27")).toBe(10);
    expect(aniosCompletosEntre("2016-02-29", "2027-02-28")).toBe(11);
    expect(aniosCompletosEntre("2016-02-29", "2027-03-01")).toBe(11);
    // En año bisiesto el aniversario es el 29.
    expect(aniosCompletosEntre("2016-02-29", "2028-02-28")).toBe(11);
    expect(aniosCompletosEntre("2016-02-29", "2028-02-29")).toBe(12);
  });

  it("ingreso un 31: en meses de 30 días el aniversario cae el último día", () => {
    expect(aniosCompletosEntre("2015-04-30", "2026-04-29")).toBe(10);
    expect(aniosCompletosEntre("2015-04-30", "2026-04-30")).toBe(11);
    expect(aniosCompletosEntre("2015-01-31", "2026-01-30")).toBe(10);
    expect(aniosCompletosEntre("2015-01-31", "2026-01-31")).toBe(11);
  });

  it("nunca devuelve negativos (ingreso posterior a la fecha)", () => {
    expect(aniosCompletosEntre("2030-01-01", "2026-01-01")).toBe(0);
  });

  it("acepta timestamps ISO y rechaza fechas imposibles o vacías", () => {
    expect(aniosCompletosEntre("2015-06-15T03:00:00.000Z", "2026-06-15")).toBe(11);
    expect(aniosCompletosEntre("2015-02-30", "2026-06-15")).toBeNull();
    expect(aniosCompletosEntre("2015-13-01", "2026-06-15")).toBeNull();
    expect(aniosCompletosEntre("basura", "2026-06-15")).toBeNull();
    expect(aniosCompletosEntre("", "2026-06-15")).toBeNull();
    expect(aniosCompletosEntre(undefined, "2026-06-15")).toBeNull();
    expect(aniosCompletosEntre("2015-06-15", null)).toBeNull();
  });
});

describe("primerDiaDelPeriodo / ultimoDiaDelPeriodo", () => {
  it("devuelven los extremos del mes", () => {
    expect(primerDiaDelPeriodo("2026-12")).toBe("2026-12-01");
    expect(ultimoDiaDelPeriodo("2026-12")).toBe("2026-12-31");
    expect(ultimoDiaDelPeriodo("2026-02")).toBe("2026-02-28");
    expect(ultimoDiaDelPeriodo("2028-02")).toBe("2028-02-29");
    expect(ultimoDiaDelPeriodo("2026-04")).toBe("2026-04-30");
  });

  it("rechazan períodos mal formados", () => {
    for (const malo of ["2026-13", "2026-00", "2026-1", "202612", "", null, undefined]) {
      expect(primerDiaDelPeriodo(malo as string)).toBeNull();
      expect(ultimoDiaDelPeriodo(malo as string)).toBeNull();
    }
  });
});

describe("antiguedadAniosAlPeriodo — se mide al PRIMER día del período", () => {
  it("el mes del aniversario todavía cuenta como 10 años (criterio documentado)", () => {
    // Aniversario 15-jun-2026: en la remuneración de junio aún no se cumplían (1-jun).
    expect(antiguedadAniosAlPeriodo("2015-06-15", "2026-06")).toBe(10);
    expect(antiguedadAniosAlPeriodo("2015-06-15", "2026-07")).toBe(11);
  });

  it("ingreso el día 1: el propio mes del aniversario ya cuenta 11", () => {
    expect(antiguedadAniosAlPeriodo("2015-06-01", "2026-06")).toBe(11);
    expect(antiguedadAniosAlPeriodo("2015-06-01", "2026-05")).toBe(10);
  });

  it("devuelve null si falta la fecha o el período", () => {
    expect(antiguedadAniosAlPeriodo(undefined, "2026-06")).toBeNull();
    expect(antiguedadAniosAlPeriodo("2015-06-01", "2026-6")).toBeNull();
  });
});

describe("evaluarCesantiaOnceAnios", () => {
  it("la regla es de 11 años", () => {
    expect(ANIOS_MAX_COTIZACION_CUENTA_CESANTIA).toBe(11);
  });

  it("aplica desde los 11 años cumplidos y no antes", () => {
    expect(evaluarCesantiaOnceAnios("2015-12-01", "2026-11")).toEqual({ estado: "no_aplica", anios: 10 });
    expect(evaluarCesantiaOnceAnios("2015-12-01", "2026-12")).toEqual({ estado: "aplica", anios: 11 });
    expect(evaluarCesantiaOnceAnios("2000-01-10", "2026-12")).toEqual({ estado: "aplica", anios: 26 });
  });

  it("trabajador nuevo: no aplica", () => {
    expect(evaluarCesantiaOnceAnios("2026-12-01", "2026-12")).toEqual({ estado: "no_aplica", anios: 0 });
  });

  it("sin fecha de ingreso válida avisa en vez de suponer", () => {
    expect(evaluarCesantiaOnceAnios(undefined, "2026-12")).toEqual({ estado: "sin_fecha", anios: null });
    expect(evaluarCesantiaOnceAnios("no-es-fecha", "2026-12").estado).toBe("sin_fecha");
    expect(evaluarCesantiaOnceAnios("2015-01-01", "periodo-malo").estado).toBe("sin_fecha");
  });

  it("deja visible la bandera de lo no verificado (mes del aniversario)", () => {
    expect(VERIFICAR_CESANTIA_11_ANIOS_MES_DEL_ANIVERSARIO).toBe(true);
  });
});

describe("fechaIngresoISODeTimestamp — fecha de ingreso en hora de Chile", () => {
  const ts = (iso: string) => ({ toDate: () => new Date(iso) });

  it("ingreso el día 1 a las 00:30 hora de Chile queda en el día 1 (no en el mes anterior)", () => {
    // Noviembre: Chile en UTC-3 -> 00:30 del 1-nov = 03:30Z.
    expect(fechaIngresoISODeTimestamp(ts("2015-11-01T03:30:00Z"))).toBe("2015-11-01");
    // Junio: Chile en UTC-4 -> 00:30 del 1-jun = 04:30Z.
    expect(fechaIngresoISODeTimestamp(ts("2019-06-01T04:30:00Z"))).toBe("2019-06-01");
  });

  it("ingreso el día 1 a las 22:30 hora de Chile NO pasa al día 2 (con UTC saldría el 2)", () => {
    // 22:30 del 1-nov (UTC-3) = 01:30Z del 2-nov.
    expect(fechaIngresoISODeTimestamp(ts("2015-11-02T01:30:00Z"))).toBe("2015-11-01");
  });

  it("el borde cambia la regla de los 11 años en el mes del aniversario", () => {
    const ingreso = fechaIngresoISODeTimestamp(ts("2015-11-02T01:30:00Z"));
    expect(evaluarCesantiaOnceAnios(ingreso, "2026-11").estado).toBe("aplica");
    // Leída en UTC (el criterio anterior) habría dado 2015-11-02 -> 10 años.
    expect(evaluarCesantiaOnceAnios("2015-11-02", "2026-11").estado).toBe("no_aplica");
  });

  it("acepta Date y rechaza valores sin fecha", () => {
    expect(fechaIngresoISODeTimestamp(new Date("2015-11-01T12:00:00Z"))).toBe("2015-11-01");
    expect(fechaIngresoISODeTimestamp(undefined)).toBeUndefined();
    expect(fechaIngresoISODeTimestamp(null)).toBeUndefined();
    expect(fechaIngresoISODeTimestamp({})).toBeUndefined();
  });

  it("lee la fecha guardada como texto por la edición antigua de la ficha", () => {
    expect(fechaIngresoISODeTimestamp("2024-03-01T00:00:00")).toBe("2024-03-01");
    expect(fechaIngresoISODeTimestamp("2015-11-01")).toBe("2015-11-01");
    expect(fechaIngresoISODeTimestamp("2023-02-29")).toBeUndefined();
    expect(fechaIngresoISODeTimestamp("no es fecha")).toBeUndefined();
    expect(fechaIngresoISODeTimestamp(new Date("no"))).toBeUndefined();
    expect(fechaIngresoISODeTimestamp({ toDate: () => new Date("no") })).toBeUndefined();
  });
});
