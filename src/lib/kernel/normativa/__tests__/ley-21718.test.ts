import { describe, it, expect } from "vitest";
import {
  isDiaHabil,
  sumarDiasHabiles,
  calcularFechaLimiteDOM,
} from "@/lib/kernel/normativa/ley-21718";

describe("Ley 21.718 - Plazos y Días Hábiles", () => {
  it("debe identificar correctamente fines de semana", () => {
    // 2026-06-13 es Sábado, 2026-06-14 es Domingo
    expect(isDiaHabil(new Date("2026-06-13T12:00:00"))).toBe(false);
    expect(isDiaHabil(new Date("2026-06-14T12:00:00"))).toBe(false);
    // 2026-06-15 es Lunes
    expect(isDiaHabil(new Date("2026-06-15T12:00:00"))).toBe(true);
  });

  it("debe identificar feriados fijos chilenos", () => {
    // 18 de septiembre
    expect(isDiaHabil(new Date("2026-09-18T12:00:00"))).toBe(false);
    // 19 de septiembre
    expect(isDiaHabil(new Date("2026-09-19T12:00:00"))).toBe(false);
    // 25 de diciembre
    expect(isDiaHabil(new Date("2026-12-25T12:00:00"))).toBe(false);
    // 1 de enero
    expect(isDiaHabil(new Date("2026-01-01T12:00:00"))).toBe(false);
  });

  it("debe sumar días hábiles saltando fines de semana y feriados", () => {
    const inicio = new Date("2026-09-16T12:00:00"); // Miércoles 16 de Sep 2026
    // Sumar 3 días hábiles
    // Jueves 17: +1 (Total 1)
    // Viernes 18: Feriado
    // Sábado 19: Fin de semana + Feriado
    // Domingo 20: Fin de semana
    // Lunes 21: +1 (Total 2)
    // Martes 22: +1 (Total 3) -> Límite
    const limite = sumarDiasHabiles(inicio, 3);

    expect(limite.getDate()).toBe(22);
    expect(limite.getMonth()).toBe(8); // Septiembre es 8 en 0-index
  });

  it("debe calcular la fecha límite DOM (30 días hábiles para PE)", () => {
    const ingreso = new Date("2026-06-01T12:00:00"); // Lunes 1 de Junio 2026
    // 30 días hábiles en Junio (aprox 21 días hábiles, sobran 9 días)
    // Julio tiene feriado el 16.
    const limite = calcularFechaLimiteDOM(ingreso, "PERMISO_EDIFICACION");
    // Verificamos que sea día hábil
    expect(isDiaHabil(limite)).toBe(true);
    // Verificamos que esté un poco más de un mes después
    expect(limite.getTime()).toBeGreaterThan(
      new Date("2026-07-01T12:00:00").getTime(),
    );
  });
});
