/**
 * Casos resueltos A MANO con las reglas publicadas de Microsoft Project, sin
 * mirar el código. Calendario: lunes 4-ene-2027 = día 0; semanas 4–8, 11–15 y
 * 18–22 de enero, sin feriados. Nombres y datos inventados.
 *
 * https://support.microsoft.com/en-us/project/link-tasks-in-a-project
 * https://support.microsoft.com/en-us/project/add-lead-or-lag-time-to-a-task
 * https://support.microsoft.com/en-gb/project/critical-fields
 * https://support.microsoft.com/en-gb/project/free-slack-task-field
 * https://support.microsoft.com/en-gb/project/milestone-task-field
 */
import { describe, expect, it } from "vitest";
import type { NodoGantt, TipoVinculo } from "../timelineEngine";
import { curvaPlanificada, curvaVigente, planificarCronograma, planificarImportadas } from "../planificador";
import type { SemanaLaboral } from "../calendarioChile";

type Pred = string | [id: string, tipo: TipoVinculo, desfase?: number];
const n = (tareaId: string, duracionDias: number, preds: Pred[] = [], extra: Partial<NodoGantt> = {}): NodoGantt => ({
  tareaId,
  partidaId: tareaId,
  duracionDias,
  predecesoras: preds.map((p) => (typeof p === "string" ? p : p[0])),
  vinculos: preds.flatMap((p) =>
    typeof p === "string" ? [] : [{ predecesora: p[0], tipo: p[1], desfase: p[2] ?? 0 }],
  ),
  recursos: [],
  avanceReal: 0,
  holgura: 0,
  ...extra,
});
const desde = (iso: string): Partial<NodoGantt> => ({ inicioEstimado: new Date(`${iso}T12:00:00Z`), inicioManual: true });
const LUNES = "2027-01-04";
const plan = (tareas: NodoGantt[], semana: SemanaLaboral = 5) => planificarCronograma(tareas, { hoyISO: LUNES, semana });
/** "mm-dd/mm-dd" del primer al último día de trabajo. */
const fechas = (tareas: NodoGantt[], semana: SemanaLaboral = 5) =>
  Object.fromEntries(
    plan(tareas, semana).tareas.map((t) => [
      t.tareaId,
      `${t.inicioEstimado!.toISOString().slice(5, 10)}/${t.terminoEstimado!.toISOString().slice(5, 10)}`,
    ]),
  );

describe("dependencias con y sin desfase", () => {
  // A dura 5 días: lunes 4 a viernes 8.
  const conA = (tipo: TipoVinculo, desfase: number, dur = 2) => fechas([n("A", 5), n("B", dur, [["A", tipo, desfase]])]).B;

  it("fin a comienzo: termina viernes y la sucesora parte el lunes", () => {
    expect(conA("FC", 0)).toBe("01-11/01-12");
    expect(conA("FC", 2)).toBe("01-13/01-14"); // espera lunes y martes
    expect(conA("FC", -2)).toBe("01-07/01-08"); // se traslapa jueves y viernes
  });

  it("comienzo a comienzo", () => {
    expect(conA("CC", 0)).toBe("01-04/01-05");
    expect(conA("CC", 3)).toBe("01-07/01-08");
  });

  it("fin a fin", () => {
    expect(conA("FF", 0)).toBe("01-07/01-08");
    expect(conA("FF", 1)).toBe("01-08/01-11"); // termina un día hábil después: lunes
    expect(conA("FF", -1)).toBe("01-06/01-07");
  });

  it("comienzo a fin, y desfases negativos sobre una predecesora que parte el lunes 11", () => {
    const red = (tipo: TipoVinculo, desfase: number) =>
      fechas([n("P", 1), n("A", 3, ["P"], desde("2027-01-11")), n("B", 2, [["A", tipo, desfase]])]).B;
    expect(red("CF", 0)).toBe("01-07/01-08");
    expect(red("CF", 2)).toBe("01-11/01-12");
    expect(red("CF", -1)).toBe("01-06/01-07");
    expect(red("CC", -2)).toBe("01-07/01-08");
  });

  it("con varias predecesoras manda la más exigente", () => {
    // Por A partiría el lunes 11; por X (3 días + espera de 4) el miércoles 13.
    expect(fechas([n("A", 5), n("X", 3), n("C", 1, ["A", ["X", "FC", 4]])]).C).toBe("01-13/01-13");
  });

  it("un adelanto no hace partir la tarea antes que la obra", () => {
    expect(fechas([n("A", 5), n("B", 1, [["A", "CC", -3]])]).B).toBe("01-04/01-04");
  });

  it("documentos antiguos sin `vinculos` siguen siendo fin a comienzo", () => {
    const antigua = n("B", 2, ["A"]);
    delete antigua.vinculos;
    expect(fechas([n("A", 5), antigua]).B).toBe("01-11/01-12");
  });
});

describe("pasada adelante y atrás, holguras y ruta crítica", () => {
  // A 0–3 · B 3–8 · C 3–5 · D 8–12 · E 5–6. Fin = 12 días.
  const red = [n("A", 3), n("B", 5, ["A"]), n("C", 2, ["A"]), n("D", 4, ["B", "C"]), n("E", 1, ["C"])];

  it("holgura total, holgura libre y ruta crítica", () => {
    const r = plan(red);
    expect(Object.fromEntries(r.tareas.map((t) => [t.tareaId, t.holgura]))).toEqual({ A: 0, B: 0, C: 3, D: 0, E: 6 });
    // C puede correrse 3 días sin atrasar la obra, pero 0 sin mover a E.
    expect(Object.fromEntries(r.holguraLibre)).toEqual({ A: 0, B: 0, C: 0, D: 0, E: 6 });
    expect(r.rutaCritica).toEqual(["A", "B", "D"]);
    expect([r.inicioISO, r.terminoISO, r.duracionTotalDiasHabiles]).toEqual(["2027-01-04", "2027-01-19", 12]);
  });

  it("la pasada atrás respeta CC y FF con desfase", () => {
    // A 0–5 · B (CC+1) 1–3 · C (FF) 2–5. Fin = 5.
    const r = plan([n("A", 5), n("B", 2, [["A", "CC", 1]]), n("C", 3, [["A", "FF"]])]);
    expect(Object.fromEntries(r.tareas.map((t) => [t.tareaId, t.holgura]))).toEqual({ A: 0, B: 2, C: 0 });
    expect(r.rutaCritica).toEqual(["A", "C"]);
  });

  it("una fecha impuesta más tarde deja holgura en la predecesora", () => {
    // B no antes del miércoles 13 (día 7); A termina en el día 5: 2 días de holgura.
    const r = plan([n("A", 5), n("B", 1, ["A"], desde("2027-01-13"))]);
    expect(r.tareas[0].holgura).toBe(2);
    expect(r.rutaCritica).toEqual(["B"]);
  });
});

describe("hitos (duración 0)", () => {
  it("cae el día en que termina su predecesora y no consume tiempo", () => {
    const red = [n("A", 5), n("H", 0, ["A"]), n("B", 2, ["H"])];
    expect(fechas(red)).toEqual({ A: "01-04/01-08", H: "01-08/01-08", B: "01-11/01-12" });
    expect(plan(red).rutaCritica).toEqual(["A", "H", "B"]);
    expect(plan(red).duracionTotalDiasHabiles).toBe(7);
  });

  it("con desfase, y como inicio de obra", () => {
    expect(fechas([n("A", 5), n("H", 0, [["A", "FC", 2]])]).H).toBe("01-12/01-12");
    expect(fechas([n("H", 0), n("A", 5, ["H"])])).toEqual({ H: "01-04/01-04", A: "01-04/01-08" });
  });

  it("vuelve a calcularse igual después de guardarse", () => {
    const una = plan([n("A", 5), n("H", 0, ["A"]), n("B", 2, ["H"])]).tareas;
    expect(fechas(una)).toEqual({ A: "01-04/01-08", H: "01-08/01-08", B: "01-11/01-12" });
  });
});

describe("semana de 5 y de 6 días, con feriados", () => {
  const red = [n("A", 5), n("B", 1, ["A"]), n("C", 1, ["B"])];
  it("con 6 días se trabaja el sábado y nunca el domingo", () => {
    expect(fechas(red, 5)).toEqual({ A: "01-04/01-08", B: "01-11/01-11", C: "01-12/01-12" });
    expect(fechas(red, 6)).toEqual({ A: "01-04/01-08", B: "01-09/01-09", C: "01-11/01-11" });
  });
  it("Navidad (viernes 25) no se trabaja en ninguna; el sábado 26 solo con 6 días", () => {
    const navidad = [n("A", 1, [], desde("2026-12-24")), n("B", 1, ["A"])];
    expect(fechas(navidad, 5).B).toBe("12-28/12-28");
    expect(fechas(navidad, 6).B).toBe("12-26/12-26");
  });
});

describe("mover y alargar recalcula las sucesoras", () => {
  it("al acortar la predecesora, la tarea con inicio fijado vuelve a su fecha, no se queda empujada", () => {
    const fijada = plan([n("A", 5), n("B", 1, ["A"], desde("2027-01-13"))]).tareas;
    const conDias = (ts: NodoGantt[], d: number) => plan(ts.map((t) => (t.tareaId === "A" ? { ...t, duracionDias: d } : t))).tareas;
    const alargada = conDias(fijada, 10);
    expect(alargada[1].inicioEstimado!.toISOString().slice(0, 10)).toBe("2027-01-18");
    expect(conDias(alargada, 5)[1].inicioEstimado!.toISOString().slice(0, 10)).toBe("2027-01-13");
  });

  it("una tarea nueva parte con la obra aunque la obra comience más adelante", () => {
    const r = planificarCronograma([n("A", 5, [], desde("2027-01-11")), n("B", 1)], { hoyISO: LUNES });
    expect(r.tareas[1].inicioEstimado!.toISOString().slice(0, 10)).toBe("2027-01-11");
  });

  it("cronograma importado: lo que coincide con sus dependencias queda libre; lo posterior, fijado", () => {
    const r = planificarImportadas([
      n("A", 5, [], { inicioEstimado: new Date("2027-01-04T12:00:00Z") }),
      n("B", 1, ["A"], { inicioEstimado: new Date("2027-01-11T12:00:00Z") }),
      n("C", 1, ["A"], { inicioEstimado: new Date("2027-01-14T12:00:00Z") }),
    ]);
    expect(r.map((t) => t.inicioManual)).toEqual([undefined, false, undefined]);
    expect(r.map((t) => t.inicioEstimado!.toISOString().slice(8, 10))).toEqual(["04", "11", "14"]);
  });
});

describe("curva planificada en las mismas fechas del Gantt", () => {
  // A: 4–8 ene (5 días) · B: 11–15 ene (5 días). A mano: viernes 8 y domingo 10 → 50 %; viernes 15 → 100 %.
  const tareas = plan([n("A", 5), n("B", 5, ["A"])]).tareas;
  it("llega a 100 % el día del término y no antes", () => {
    expect(curvaPlanificada(tareas).map((p) => [p.fecha.toISOString().slice(0, 10), p.avancePct])).toEqual([
      ["2027-01-03", 0],
      ["2027-01-10", 50],
      ["2027-01-15", 100],
    ]);
  });
  it("corrige la curva guardada en días corridos y conserva la guardada si no hay datos", () => {
    const vieja = [{ fecha: "2027-01-14", avancePct: 100 }];
    expect(curvaVigente({ tareas, curvaS: vieja }).at(-1)).toEqual({ fecha: "2027-01-15", avancePct: 100 });
    expect(curvaVigente({ tareas: [{ tareaId: "x" }], curvaS: vieja })).toEqual(vieja);
    expect(curvaVigente(null)).toEqual([]);
  });
});

describe("datos incompletos", () => {
  it("duraciones ilegibles valen 1 día; no se rompe sin predecesoras ni fechas", () => {
    const rotas = [
      { tareaId: "A", duracionDias: null },
      { tareaId: "B", duracionDias: "x", predecesoras: ["A", "no-existe"], vinculos: [null] },
      { tareaId: "C", duracionDias: -4 },
    ] as unknown as NodoGantt[];
    expect(plan(rotas).tareas.map((t) => t.duracionDias)).toEqual([1, 1, 1]);
    expect(fechas(rotas).B).toBe("01-05/01-05");
  });
});
