import { describe, expect, it, vi } from "vitest";

const jornada = (trabajadorId: string, fecha: string, over: Record<string, unknown> = {}) => ({
  trabajadorId,
  fecha,
  horasOrdinarias: 8,
  horasExtra: 2,
  minutosAtraso: 0,
  estadoJornada: "completa",
  anomalias: [],
  ...over,
});

vi.mock("@/lib/repositories/AsistenciaRepository", () => ({
  AsistenciaRepository: class {
    getResumenesPorMes = async () => [
      jornada("ana", "2026-12-02", { estadoHorasExtra: "aprobado", horasExtraAprobadas: 2 }),
      jornada("ana", "2026-12-03", { estadoHorasExtra: "aprobado", horasExtraAprobadas: 5 }), // topada a 2 marcadas
      jornada("ana", "2026-12-04", { estadoHorasExtra: "rechazado" }),
      jornada("beto", "2026-12-02"), // sin decisión = pendiente
      jornada("beto", "2026-12-05", { estadoHorasExtra: "aprobado", horasExtraAprobadas: 1.5 }),
      jornada("otro", "2027-01-01", { estadoHorasExtra: "aprobado", horasExtraAprobadas: 2 }), // fuera del mes
    ];
  },
}));
vi.mock("@/lib/repositories/HRRepository", () => ({ HRRepository: class {} }));

import { horasExtraAprobadasPorTrabajador } from "../horasExtraPeriodoService";

describe("horasExtraAprobadasPorTrabajador (cierre masivo)", () => {
  it("suma solo las aprobadas (topadas a lo marcado) y separa las pendientes", async () => {
    const m = await horasExtraAprobadasPorTrabajador("org", "2026-12");
    expect(m.get("ana")).toEqual({ aprobadas: 4, pendientes: 0 });
    expect(m.get("beto")).toEqual({ aprobadas: 1.5, pendientes: 2 });
    expect(m.has("otro")).toBe(false);
  });
});
