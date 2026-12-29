import { describe, expect, it } from "vitest";
import { vinculoTerminado } from "../vinculo";

const AHORA = new Date("2026-12-29T15:00:00.000Z");

describe("vinculoTerminado", () => {
  it("inactivo y finiquitado cortan; los demás estados no", () => {
    expect(vinculoTerminado({ estado: "inactivo" }, AHORA)).toBe(true);
    expect(vinculoTerminado({ estado: "finiquitado", fechaTermino: "2026-12-01" }, AHORA)).toBe(true);
    for (const estado of ["activo", "licencia", "suspendido", undefined]) {
      expect(vinculoTerminado({ estado }, AHORA)).toBe(false);
    }
    expect(vinculoTerminado(undefined, AHORA)).toBe(true);
  });

  it("con término hoy o futuro (finiquito adelantado) todavía trabaja", () => {
    expect(vinculoTerminado({ estado: "inactivo", fechaTermino: "2026-12-29" }, AHORA)).toBe(false);
    expect(vinculoTerminado({ estado: "inactivo", fechaTermino: "2026-12-31" }, AHORA)).toBe(false);
    expect(vinculoTerminado({ estado: "inactivo", fechaTermino: "2026-12-28" }, AHORA)).toBe(true);
  });
});
