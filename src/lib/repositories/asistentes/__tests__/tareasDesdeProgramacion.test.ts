import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: vi.fn() }));
import { tareasDesdeProgramacion } from "../ReunionesAdminRepository";

describe("reuniones: partidas atrasadas desde la pantalla Programación", () => {
  it("usa las fechas, el nombre y el avance que muestra el Gantt", () => {
    const r = tareasDesdeProgramacion(
      {
        tareas: [
          { tareaId: "1", partidaId: "p1", duracionDias: 5, predecesoras: [], inicioEstimado: { toDate: () => new Date("2027-01-04T12:00:00Z") }, inicioManual: true, avanceReal: 0 },
          { tareaId: "2", partidaId: "", nombre: "Entrega", duracionDias: 2, predecesoras: ["1"], inicioManual: false, avanceReal: 10 },
          null,
        ],
        lineaBase: { fijadaEl: "2027-01-04", tareas: [{ tareaId: "1", inicio: "2027-01-04", termino: "2027-01-07" }] },
      },
      [{ id: "p1", descripcion: "Excavación", avancePct: 80 }],
    );
    expect(r).toEqual([
      { id: "1", nombre: "Excavación", fechaFinPlanificada: "2027-01-08", fechaFinLineaBase: "2027-01-07", avanceCalculado: 80 },
      { id: "2", nombre: "Entrega", fechaFinPlanificada: "2027-01-12", fechaFinLineaBase: undefined, avanceCalculado: 10 },
    ]);
  });
});
