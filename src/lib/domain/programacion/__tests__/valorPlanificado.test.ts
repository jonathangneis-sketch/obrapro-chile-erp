import { describe, expect, it } from "vitest";
import { calcularBaseProgramada, curvaSemanal } from "../valorPlanificado";

const tarea = (tareaId: string, partidaId: string, inicioEstimado: string, terminoEstimado: string, duracionDias: number) =>
  ({ tareaId, partidaId, inicioEstimado, terminoEstimado, duracionDias });
const en = (b: ReturnType<typeof calcularBaseProgramada>, fecha: string) =>
  b.curva.find((p) => p.fecha === fecha)?.avancePct;

describe("calcularBaseProgramada", () => {
  it("pesa por monto, no por días: la partida cara y corta manda", () => {
    // A: $900 en 2 días (lun 8 y mar 9). B: $100 en 8 días (mié 10 al vie 19 de junio, 8 hábiles).
    const b = calcularBaseProgramada(
      { tareas: [tarea("1", "A", "2026-06-08", "2026-06-09", 2), tarea("2", "B", "2026-06-10", "2026-06-19", 8)] },
      [{ id: "A", subtotal: 900 }, { id: "B", subtotal: 100 }],
    );
    expect(en(b, "2026-06-07")).toBe(0);
    expect(en(b, "2026-06-08")).toBe(45); // 1 de 2 días de $900
    expect(en(b, "2026-06-09")).toBe(90); // por días sería 2 de 10 = 20 %
    expect(en(b, "2026-06-12")).toBeCloseTo(93.75, 6); // + 3/8 de $100
    expect(en(b, "2026-06-14")).toBeCloseTo(93.75, 6); // el fin de semana no avanza
    expect(en(b, "2026-06-19")).toBe(100);
  });

  it("una partida en varias tareas reparte su monto por los días de cada una", () => {
    // $1.000 en 1 + 3 días: la primera tarea vale 250.
    const b = calcularBaseProgramada(
      { tareas: [tarea("1", "A", "2026-06-08", "2026-06-08", 1), tarea("2", "A", "2026-06-15", "2026-06-17", 3)] },
      [{ id: "A", subtotal: 1000 }],
    );
    expect(en(b, "2026-06-08")).toBe(25);
    expect(en(b, "2026-06-12")).toBe(25);
    expect(en(b, "2026-06-15")).toBe(50);
  });

  it("informa lo que queda fuera: partidas sin tarea y tareas sin partida (los hitos no cuentan)", () => {
    const b = calcularBaseProgramada(
      { tareas: [
        tarea("1", "A", "2026-06-08", "2026-06-12", 5),
        tarea("2", "", "2026-06-08", "2026-06-30", 16),
        tarea("3", "", "2026-06-08", "2026-06-08", 0),
      ] },
      [{ id: "A", subtotal: 300 }, { id: "B", subtotal: 700 }, { id: "C", subtotal: 0 }],
    );
    expect(b).toMatchObject({ idsProgramadas: ["A"], montoProgramado: 300, montoSinProgramar: 700, tareasSinPartida: 1 });
    expect(b.curva.at(-1)).toEqual({ fecha: "2026-06-12", avancePct: 100 });
  });

  it("partida con solo un hito: se gana entera en su fecha", () => {
    const b = calcularBaseProgramada(
      { tareas: [tarea("1", "A", "2026-06-08", "2026-06-09", 2), tarea("2", "B", "2026-06-10", "2026-06-10", 0)] },
      [{ id: "A", subtotal: 50 }, { id: "B", subtotal: 50 }],
    );
    expect(en(b, "2026-06-09")).toBe(50);
    expect(en(b, "2026-06-10")).toBe(100);
  });

  it("si el enlace apunta a una partida que se volvió a crear, la encuentra por su código", () => {
    const b = calcularBaseProgramada(
      { tareas: [tarea("APU-1", "id-viejo", "2026-06-08", "2026-06-09", 2)] },
      [{ id: "id-nuevo", codigo: "APU-1", subtotal: 100 }],
    );
    expect(b).toMatchObject({ idsProgramadas: ["id-nuevo"], tareasSinPartida: 0, montoSinProgramar: 0 });
  });

  it("una tarea «Sin partida» no se enlaza sola porque su número coincida con un código", () => {
    // Un programa de MS Project numera las tareas 1, 2, 3…, igual que los códigos del presupuesto.
    const b = calcularBaseProgramada(
      { tareas: [tarea("1", "", "2026-06-08", "2026-06-12", 5)] },
      [{ id: "A", codigo: "1", subtotal: 300 }],
    );
    expect(b).toMatchObject({ idsProgramadas: [], montoSinProgramar: 300, tareasSinPartida: 1 });
  });

  it("sin tareas enlazadas no hay curva; sin programa tampoco falla", () => {
    expect(calcularBaseProgramada({ tareas: [tarea("1", "Z", "2026-06-08", "2026-06-09", 2)] }, [{ id: "A", subtotal: 5 }]).curva).toEqual([]);
    expect(calcularBaseProgramada(null, [{ id: "A", subtotal: 5 }])).toMatchObject({ curva: [], montoSinProgramar: 5 });
  });

  it("recalcula las fechas con las dependencias y salta los feriados, igual que el Gantt", () => {
    const nodo = (tareaId: string, duracionDias: number, predecesoras: string[], extra = {}) => ({
      tareaId, partidaId: tareaId, duracionDias, predecesoras, recursos: [], avanceReal: 0, holgura: 0, ...extra,
    });
    const b = calcularBaseProgramada(
      { tareas: [
        nodo("radier", 5, [], { inicioEstimado: "2026-12-14", inicioManual: true, noAntesDe: "2026-12-14" }),
        nodo("muro", 10, ["radier"]), nodo("pilares", 5, ["muro"]),
      ] },
      [{ id: "radier", subtotal: 2_650_000 }, { id: "muro", subtotal: 1_000_000 }, { id: "pilares", subtotal: 590_000 }],
    );
    expect(en(b, "2026-12-30")).toBeCloseTo((3_350_000 / 4_240_000) * 100, 6);
    expect(b.curva.at(-1)!.fecha).toBe("2027-01-12");
    expect(curvaSemanal(b.curva).map((p) => p.fecha)).toEqual([
      "2026-12-13", "2026-12-20", "2026-12-27", "2027-01-03", "2027-01-10", "2027-01-12",
    ]);
  });
});
