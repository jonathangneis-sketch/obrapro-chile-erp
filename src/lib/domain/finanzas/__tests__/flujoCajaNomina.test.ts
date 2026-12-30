import { describe, expect, it } from "vitest";
import { periodosConNominaReal } from "../flujoCajaNomina";

describe("flujo de caja: períodos con nómina real (no se proyectan de nuevo)", () => {
  it("cuenta la nómina real del período esté pendiente o ya pagada", () => {
    const periodos = periodosConNominaReal([
      { origen: "nomina", estado: "Pendiente", periodo: "2026-12" },
      { origen: "nomina", estado: "Pagada", periodo: "2026-11" },
    ]);
    expect([...periodos].sort()).toEqual(["2026-11", "2026-12"]);
  });

  it("una nómina ya pagada impide la proyección virtual de ese mes (sin doble conteo)", () => {
    expect(periodosConNominaReal([{ origen: "nomina", estado: "Pagada", periodo: "2027-01" }]).has("2027-01")).toBe(true);
  });

  it("ignora obligaciones anuladas, de otro origen o sin período", () => {
    const periodos = periodosConNominaReal([
      { origen: "nomina", estado: "Anulada", periodo: "2026-12" },
      { origen: "manual", estado: "Pendiente", periodo: "2026-12" },
      { origen: "nomina", estado: "Pendiente" },
      { origen: "nomina", estado: "Pendiente", periodo: "" },
    ]);
    expect(periodos.size).toBe(0);
  });
});
