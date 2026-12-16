import { describe, it, expect } from "vitest";
import {
  esDiaHabil,
  proximoDiaHabil,
  sumarDiasHabiles,
  diasHabilesEntre,
  calendarioCubre,
} from "../calendarioChile";

// Datos de calendario reales de Chile (feriados legales), sin datos personales.
// 2026-05-21 (jueves) = Glorias Navales; 2026-12-25 (viernes) = Navidad.
describe("calendarioChile: días hábiles con feriados", () => {
  it("un feriado entre semana no es día hábil, ni sábado ni domingo", () => {
    expect(esDiaHabil("2026-05-20")).toBe(true); // miércoles
    expect(esDiaHabil("2026-05-21")).toBe(false); // feriado jueves
    expect(esDiaHabil("2026-12-25")).toBe(false); // feriado viernes
    expect(esDiaHabil("2026-12-26")).toBe(false); // sábado
    expect(esDiaHabil("2026-12-27")).toBe(false); // domingo
  });

  it("sumar un día hábil salta el feriado", () => {
    expect(sumarDiasHabiles("2026-05-20", 1)).toBe("2026-05-22");
    expect(sumarDiasHabiles("2026-12-24", 1)).toBe("2026-12-28"); // Navidad + fin de semana
  });

  it("restar días hábiles también salta el feriado", () => {
    expect(sumarDiasHabiles("2026-05-22", -1)).toBe("2026-05-20");
  });

  it("con 0 días mueve un feriado al siguiente día hábil", () => {
    expect(sumarDiasHabiles("2026-12-25", 0)).toBe("2026-12-28");
    expect(proximoDiaHabil("2026-05-21")).toBe("2026-05-22");
    expect(proximoDiaHabil("2026-05-20")).toBe("2026-05-20");
  });

  it("cuenta los días hábiles entre dos fechas sin contar feriados", () => {
    expect(diasHabilesEntre("2026-12-24", "2026-12-28")).toBe(1);
    expect(diasHabilesEntre("2026-05-20", "2026-05-22")).toBe(1);
    expect(diasHabilesEntre("2026-12-28", "2026-12-24")).toBe(-1);
  });

  it("sumar y contar son operaciones inversas aunque haya feriados en medio", () => {
    for (const n of [1, 2, 5, 9, 15]) {
      expect(diasHabilesEntre("2026-12-02", sumarDiasHabiles("2026-12-02", n))).toBe(n);
    }
  });

  it("avisa cuando una fecha cae fuera de los años con feriados cargados", () => {
    expect(calendarioCubre("2026-11-02")).toBe(true);
    expect(calendarioCubre("2027-12-31")).toBe(true);
    expect(calendarioCubre("2028-03-01")).toBe(false);
  });
});
