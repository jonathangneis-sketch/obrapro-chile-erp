import { describe, expect, it } from "vitest";
import { calcularPartidasAtrasadas, planificadoTarea, terminoEfectivo, type PartidaFuente, type TareaGanttFuente } from "..";

const t = (o: Partial<TareaGanttFuente> & { tareaId: string }): TareaGanttFuente => ({
  partidaId: o.tareaId, inicio: "2026-10-01", termino: null, duracionDias: 10, avanceReal: 0, ...o,
});
const p = (id: string, avancePct: number, descripcion = `Partida ${id}`): PartidaFuente => ({
  id, descripcion, cantidad: 10, precioUnitario: 1, subtotal: 10, avancePct,
});

describe("planificadoTarea", () => {
  it("cuenta días hábiles, con el de corte incluido; 0 antes y 100 al terminar", () => {
    // Jueves 1 al miércoles 7 de octubre: 5 días hábiles.
    const x = t({ tareaId: "a", inicio: "2026-10-01", termino: "2026-10-07" });
    expect(planificadoTarea(x, "2026-09-30")).toBe(0);
    expect(planificadoTarea(x, "2026-10-01")).toBe(20);
    expect(planificadoTarea(x, "2026-10-02")).toBe(40);
    expect(planificadoTarea(x, "2026-10-04")).toBe(40); // el fin de semana no avanza
    expect(planificadoTarea(x, "2026-10-07")).toBe(100);
    expect(planificadoTarea(x, "2026-12-01")).toBe(100);
  });
  it("con semana de seis días el sábado también avanza", () => {
    const x = t({ tareaId: "a", inicio: "2026-10-01", termino: "2026-10-06" }); // jue, vie, sáb, lun, mar
    expect(planificadoTarea(x, "2026-10-03", 6)).toBe(60);
    expect(planificadoTarea(x, "2026-10-03", 5)).toBe(50);
  });
  it("calcula el término con la duración en días hábiles si falta", () => {
    expect(terminoEfectivo(t({ tareaId: "a", inicio: "2026-10-01", duracionDias: 10 }))).toBe("2026-10-15"); // el lunes 12 es feriado
    expect(terminoEfectivo(t({ tareaId: "a", inicio: null }))).toBeNull();
    expect(terminoEfectivo(t({ tareaId: "a", duracionDias: 0 }))).toBeNull();
  });
  it("sin fechas devuelve null (la tarea no se evalúa)", () => {
    expect(planificadoTarea(t({ tareaId: "a", inicio: null }), "2026-10-06")).toBeNull();
    expect(planificadoTarea(t({ tareaId: "a", inicio: "2026-13-40" }), "2026-10-06")).toBeNull();
  });
});

describe("calcularPartidasAtrasadas", () => {
  it("sin Gantt devuelve vacío", () => {
    expect(calcularPartidasAtrasadas(null, [], "2026-10-06")).toEqual([]);
    expect(calcularPartidasAtrasadas([], [], "2026-10-06")).toEqual([]);
  });
  it("calcula desvío en puntos y días equivalentes", () => {
    const r = calcularPartidasAtrasadas([t({ tareaId: "a", inicio: "2026-10-01", duracionDias: 10 })], [p("a", 20)], "2026-10-08");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ planificadoPct: 60, realPct: 20, desvioPct: 40, diasAtraso: 4 });
  });
  it("no lista partidas al día, adelantadas, terminadas ni sin empezar", () => {
    const tareas = [
      t({ tareaId: "ok", inicio: "2026-10-01" }),
      t({ tareaId: "adelantada", inicio: "2026-10-01" }),
      t({ tareaId: "terminada", inicio: "2026-10-01" }),
      t({ tareaId: "futura", inicio: "2026-11-01" }),
    ];
    const partidas = [p("ok", 70), p("adelantada", 95), p("terminada", 100), p("futura", 0)];
    expect(calcularPartidasAtrasadas(tareas, partidas, "2026-10-08")).toEqual([]);
  });
  it("tolera ruido menor a 1 punto", () => {
    const r = calcularPartidasAtrasadas([t({ tareaId: "a", inicio: "2026-10-01", duracionDias: 100 })], [p("a", 6.6)], "2026-10-08");
    expect(r).toEqual([]); // 6 de 100 días hábiles: no hay atraso
  });
  it("usa el avance de la tarea si la partida no tiene ninguno, y el de la partida si existe", () => {
    const a = calcularPartidasAtrasadas([t({ tareaId: "a", inicio: "2026-10-01", avanceReal: 10 })], [p("a", 0)], "2026-10-08");
    expect(a[0].realPct).toBe(10);
    const b = calcularPartidasAtrasadas([t({ tareaId: "b", inicio: "2026-10-01", avanceReal: 10 })], [p("b", 40)], "2026-10-08");
    expect(b[0].realPct).toBe(40);
    const c = calcularPartidasAtrasadas([t({ tareaId: "c", inicio: "2026-10-01", avanceReal: 10 })], [], "2026-10-08");
    expect(c[0].realPct).toBe(10);
  });
  it("ordena por días y recorta al máximo", () => {
    const tareas = Array.from({ length: 12 }, (_, i) => t({ tareaId: `t${i}`, inicio: "2026-10-01", duracionDias: 10 + i }));
    const partidas = tareas.map((x) => p(x.tareaId, 0));
    const r = calcularPartidasAtrasadas(tareas, partidas, "2026-10-12");
    expect(r).toHaveLength(8);
    expect(r[0].diasAtraso).toBeGreaterThanOrEqual(r[7].diasAtraso);
  });
  it("desempata por desvío y luego por nombre (orden estable)", () => {
    const tareas = [t({ tareaId: "b", duracionDias: 10 }), t({ tareaId: "a", duracionDias: 10 })];
    const partidas = [p("b", 0, "Beta"), p("a", 0, "Alfa")];
    expect(calcularPartidasAtrasadas(tareas, partidas, "2026-10-08").map((x) => x.nombre)).toEqual(["Alfa", "Beta"]);
  });
});
