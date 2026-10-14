import { describe, expect, it } from "vitest";
import {
  compararFechas,
  diaIsoDeSemana,
  diasEntre,
  domingoDeSemana,
  esFechaISO,
  fechaEnSantiago,
  formatoCorto,
  lunesDeSemana,
  numeroDeDia,
  semanaIso,
  sumarDias,
} from "../fechas";

describe("esFechaISO", () => {
  it("acepta fechas reales y rechaza las que no existen", () => {
    expect(esFechaISO("2026-10-14")).toBe(true);
    expect(esFechaISO("2024-02-29")).toBe(true);
    expect(esFechaISO("2026-02-29")).toBe(false);
    expect(esFechaISO("2026-13-01")).toBe(false);
    expect(esFechaISO("2026-00-10")).toBe(false);
    expect(esFechaISO("2026-10-00")).toBe(false);
    expect(esFechaISO("14-10-2026")).toBe(false);
    expect(esFechaISO("2026-10-14T00:00:00Z")).toBe(false);
    expect(esFechaISO(null)).toBe(false);
    expect(esFechaISO(20261014)).toBe(false);
  });
});

describe("aritmética de días", () => {
  it("suma y resta días cruzando mes, año y bisiestos", () => {
    expect(sumarDias("2026-10-31", 1)).toBe("2026-11-01");
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(sumarDias("2024-02-28", 1)).toBe("2024-02-29");
    expect(sumarDias("2025-02-28", 1)).toBe("2025-03-01");
    expect(sumarDias("2026-01-01", -1)).toBe("2025-12-31");
    expect(sumarDias("2026-10-14", 0)).toBe("2026-10-14");
  });

  it("diasEntre y compararFechas son consistentes", () => {
    expect(diasEntre("2026-10-01", "2026-10-14")).toBe(13);
    expect(diasEntre("2026-10-14", "2026-10-01")).toBe(-13);
    expect(compararFechas("2026-10-01", "2026-10-14")).toBeLessThan(0);
    expect(compararFechas("2026-10-14", "2026-10-14")).toBe(0);
  });

  it("numeroDeDia lanza con fechas inválidas", () => {
    expect(() => numeroDeDia("2026-02-30")).toThrow(RangeError);
  });
});

describe("semana ISO", () => {
  it("día de la semana: 1 = lunes … 7 = domingo", () => {
    expect(diaIsoDeSemana("2026-10-12")).toBe(1); // lunes
    expect(diaIsoDeSemana("2026-10-14")).toBe(3); // miércoles
    expect(diaIsoDeSemana("2026-10-18")).toBe(7); // domingo
    expect(diaIsoDeSemana("1970-01-01")).toBe(4); // jueves
  });

  it("lunes y domingo de la semana", () => {
    expect(lunesDeSemana("2026-10-14")).toBe("2026-10-12");
    expect(lunesDeSemana("2026-10-12")).toBe("2026-10-12");
    expect(lunesDeSemana("2026-10-18")).toBe("2026-10-12");
    expect(domingoDeSemana("2026-10-14")).toBe("2026-10-18");
  });

  it("numera según ISO 8601", () => {
    expect(semanaIso("2026-10-14").etiqueta).toBe("2026-W42");
    expect(semanaIso("2026-01-01").etiqueta).toBe("2026-W01"); // jueves
    // Fin de año: 2026 tiene 53 semanas (el 1-ene-2026 es jueves)
    expect(semanaIso("2026-12-31").etiqueta).toBe("2026-W53");
    expect(semanaIso("2027-01-01").etiqueta).toBe("2026-W53");
    expect(semanaIso("2027-01-03").etiqueta).toBe("2026-W53");
    expect(semanaIso("2027-01-04").etiqueta).toBe("2027-W01");
    // Inicio de año que pertenece al año anterior / siguiente
    expect(semanaIso("2021-01-03").etiqueta).toBe("2020-W53");
    expect(semanaIso("2024-12-30").etiqueta).toBe("2025-W01");
    expect(semanaIso("2025-12-29").etiqueta).toBe("2026-W01");
    expect(semanaIso("2020-12-31").etiqueta).toBe("2020-W53");
  });
});

describe("fechaEnSantiago (America/Santiago)", () => {
  it("usa UTC-3 en horario de verano chileno (octubre)", () => {
    // 02:00Z del lunes 12 = 23:00 del domingo 11 en Santiago
    expect(fechaEnSantiago(new Date("2026-10-12T02:00:00Z"))).toBe("2026-10-11");
    expect(fechaEnSantiago(new Date("2026-10-12T03:00:00Z"))).toBe("2026-10-12");
  });

  it("usa UTC-4 en horario de invierno (julio)", () => {
    expect(fechaEnSantiago(new Date("2026-07-13T03:59:00Z"))).toBe("2026-07-12");
    expect(fechaEnSantiago(new Date("2026-07-13T04:00:00Z"))).toBe("2026-07-13");
  });

  it("el domingo por la noche en Chile todavía es la semana anterior", () => {
    const domingoNoche = fechaEnSantiago(new Date("2026-10-12T01:30:00Z"));
    expect(domingoNoche).toBe("2026-10-11");
    expect(semanaIso(domingoNoche).etiqueta).toBe("2026-W41");
    expect(semanaIso(fechaEnSantiago(new Date("2026-10-12T12:00:00Z"))).etiqueta).toBe("2026-W42");
  });

  it("rechaza instantes inválidos", () => {
    expect(() => fechaEnSantiago(new Date("no es fecha"))).toThrow(RangeError);
  });
});

describe("formatoCorto", () => {
  it("formatea dd-mm-aaaa y devuelve — si no hay fecha", () => {
    expect(formatoCorto("2026-10-14")).toBe("14-10-2026");
    expect(formatoCorto(null)).toBe("—");
    expect(formatoCorto("basura")).toBe("—");
  });
});
