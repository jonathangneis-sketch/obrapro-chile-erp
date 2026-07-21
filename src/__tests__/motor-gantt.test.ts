import { describe, it, expect } from "vitest";
import { MotorGantt, Tarea } from "@/lib/engines/motor-gantt";

describe("Motor Gantt — CPM", () => {
  const getTareasBase = (): Tarea[] => [
    {
      id: "A",
      nombre: "A",
      inicio: new Date("2026-01-01T00:00:00Z"),
      duracion: 5,
      dependencias: [],
      avance: 0,
    },
    {
      id: "B",
      nombre: "B",
      inicio: new Date("2026-01-01T00:00:00Z"),
      duracion: 3,
      dependencias: ["A"],
      avance: 0,
    },
    {
      id: "C",
      nombre: "C",
      inicio: new Date("2026-01-01T00:00:00Z"),
      duracion: 4,
      dependencias: ["A"],
      avance: 0,
    },
    {
      id: "D",
      nombre: "D",
      inicio: new Date("2026-01-01T00:00:00Z"),
      duracion: 2,
      dependencias: ["B", "C"],
      avance: 0,
    },
  ];

  it("Cálculo de fechas (forward pass ES/EF y backward pass LS/LF)", () => {
    const tareas = getTareasBase();
    const result = MotorGantt.calcularFechas(tareas);
    const map = new Map(result.map((t) => [t.id, t]));

    // A: 5 días. ES: +0, EF: +5
    expect(
      map.get("A")!.finTemprano.getTime() -
        map.get("A")!.inicioTemprano.getTime(),
    ).toBe(5 * 86400000);

    // B depende de A. EF_B = EF_A + 3
    expect(map.get("B")?.inicioTemprano).toEqual(map.get("A")?.finTemprano);

    // C depende de A. EF_C = EF_A + 4
    expect(map.get("C")?.inicioTemprano).toEqual(map.get("A")?.finTemprano);

    // D depende de B y C. ES_D = max(EF_B, EF_C) = EF_C
    expect(map.get("D")?.inicioTemprano).toEqual(map.get("C")?.finTemprano);
  });

  it("Cálculo de holguras (LS-ES o LF-EF)", () => {
    const tareas = getTareasBase();
    const result = MotorGantt.calcularFechas(tareas);
    const map = new Map(result.map((t) => [t.id, t]));

    // B no está en ruta crítica, tiene holgura
    // A dura 5. B dura 3. C dura 4. D depende de B y C.
    // Camino A-C-D = 5 + 4 + 2 = 11 días
    // Camino A-B-D = 5 + 3 + 2 = 10 días
    // Holgura de B = 1 día
    expect(map.get("B")?.holgura).toBe(1);

    // Holgura = LF - EF o LS - ES
    const tB = map.get("B")!;
    const lf_ef = Math.round(
      (tB.finTardio.getTime() - tB.finTemprano.getTime()) / 86400000,
    );
    expect(tB.holgura).toBe(lf_ef);
  });

  it("Ruta crítica (tareas con holgura=0)", () => {
    const tareas = getTareasBase();
    const result = MotorGantt.calcularFechas(tareas);
    const ruta = MotorGantt.calcularRutaCritica(result);

    // La ruta crítica debe ser A -> C -> D
    expect(ruta).toEqual(["A", "C", "D"]);
  });

  it("Curva S (Cálculo de avance ponderado acumulado)", () => {
    const tareas = getTareasBase();
    const result = MotorGantt.calcularFechas(tareas);
    const curva = MotorGantt.calcularCurvaS(result, 7); // intervalos semanales

    expect(curva.length).toBeGreaterThan(0);
    expect(curva[0].avancePct).toBe(0); // Inicio del proyecto
    expect(curva[curva.length - 1].avancePct).toBe(100); // Fin del proyecto = 100%
  });

  it("integrarAvanceFisico: actualiza porcentaje de avance según cantidades", () => {
    const tareas = getTareasBase();
    tareas[0].cantidadTotal = 100;
    tareas[1].cantidadTotal = 50;

    MotorGantt.integrarAvanceFisico(tareas, {
      A: { totalEjecutado: 25 },
      B: { totalEjecutado: 50 },
    });

    expect(tareas[0].avance).toBe(25); // 25 de 100 = 25%
    expect(tareas[1].avance).toBe(100); // 50 de 50 = 100%
  });
});
