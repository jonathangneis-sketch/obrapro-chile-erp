import { describe, expect, it } from "vitest";
import { escalaInicial } from "../escalaGantt";

describe("escala con que se abre la Gantt", () => {
  it("una obra corta se abre en días", () => {
    expect(escalaInicial("2026-10-05", "2026-10-30")).toBe("dia");
  });
  it("una obra de varios meses se abre en semanas y una de más de ocho, en meses", () => {
    expect(escalaInicial("2026-10-05", "2027-03-18")).toBe("semana");
    expect(escalaInicial("2026-10-05", "2027-10-05")).toBe("mes");
  });
  it("sin fechas calculadas no falla", () => {
    expect(escalaInicial(null, null)).toBe("dia");
  });
});
