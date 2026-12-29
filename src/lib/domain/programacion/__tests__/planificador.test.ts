import { describe, it, expect } from "vitest";
import type { NodoGantt } from "../timelineEngine";
import {
  planificarCronograma,
  nodosDesdePartidas,
  aplicarAvanceDesdePartidas,
  costoDelAtraso,
} from "../planificador";

const n = (tareaId: string, duracionDias: number, predecesoras: string[] = [], extra: Partial<NodoGantt> = {}): NodoGantt => ({
  tareaId,
  partidaId: tareaId,
  duracionDias,
  predecesoras,
  recursos: [],
  avanceReal: 0,
  holgura: 0, // como lo dejaba la importación: todo en 0
  ...extra,
});

const iso = (d: Date | undefined) => d?.toISOString().slice(0, 10);
const porId = (tareas: NodoGantt[]) => Object.fromEntries(tareas.map((t) => [t.tareaId, t]));
// 2026-12-21 es lunes; el viernes 25 es Navidad.
const HOY = "2026-12-21";

describe("planificarCronograma: fechas en días hábiles de Chile", () => {
  it("encadena las tareas y salta fines de semana y el feriado de Navidad", () => {
    const r = planificarCronograma([n("A", 3), n("B", 2, ["A"]), n("C", 1, ["B"])], { hoyISO: HOY });
    const t = porId(r.tareas);
    expect([iso(t.A.inicioEstimado), iso(t.A.terminoEstimado)]).toEqual(["2026-12-21", "2026-12-23"]);
    // B parte el jueves 24 y su segundo día es el lunes 28 (25 feriado, 26-27 fin de semana)
    expect([iso(t.B.inicioEstimado), iso(t.B.terminoEstimado)]).toEqual(["2026-12-24", "2026-12-28"]);
    expect([iso(t.C.inicioEstimado), iso(t.C.terminoEstimado)]).toEqual(["2026-12-29", "2026-12-29"]);
    expect(r.terminoISO).toBe("2026-12-29");
    expect(r.duracionTotalDiasHabiles).toBe(6);
  });

  it("no hace partir todas las tareas el mismo día: las dependientes parten después", () => {
    const r = planificarCronograma([n("A", 2), n("B", 2, ["A"])], { hoyISO: HOY });
    const t = porId(r.tareas);
    expect(iso(t.B.inicioEstimado)).not.toBe(iso(t.A.inicioEstimado));
  });
});

describe("planificarCronograma: ruta crítica con holguras", () => {
  // A(5) -> B(3) -> D(1)   y   A(5) -> C(1) -> D(1): C tiene 2 días de holgura
  const red = [n("A", 5), n("B", 3, ["A"]), n("C", 1, ["A"]), n("D", 1, ["B", "C"])];

  it("solo son críticas las tareas con holgura 0, aunque la entrada traiga holgura 0 en todas", () => {
    const r = planificarCronograma(red, { hoyISO: HOY });
    expect(r.rutaCritica).toEqual(["A", "B", "D"]);
    const t = porId(r.tareas);
    expect(t.C.holgura).toBe(2);
    expect(t.A.holgura).toBe(0);
    expect(t.D.holgura).toBe(0);
  });

  it("una tarea suelta y corta tiene holgura hasta el término de la obra", () => {
    const r = planificarCronograma([n("A", 5), n("Suelta", 2)], { hoyISO: HOY });
    const t = porId(r.tareas);
    expect(t.Suelta.holgura).toBe(3);
    expect(r.rutaCritica).toEqual(["A"]);
  });

  it("la duración total es el camino más largo, no la suma de todas las tareas", () => {
    const r = planificarCronograma(red, { hoyISO: HOY });
    expect(r.duracionTotalDiasHabiles).toBe(9); // 5 + 3 + 1
  });

  it("ignora predecesoras que no existen", () => {
    const r = planificarCronograma([n("A", 2, ["X"])], { hoyISO: HOY });
    expect(r.ciclo).toEqual([]);
    expect(r.rutaCritica).toEqual(["A"]);
  });

  it("detecta dependencias circulares sin lanzar error y no inventa fechas", () => {
    const r = planificarCronograma([n("A", 2, ["B"]), n("B", 2, ["A"]), n("C", 1)], { hoyISO: HOY });
    expect(r.ciclo.sort()).toEqual(["A", "B"]);
    expect(r.rutaCritica).toEqual([]);
    expect(r.tareas).toHaveLength(3);
  });

  it("una tarea que depende de sí misma es un ciclo", () => {
    expect(planificarCronograma([n("A", 2, ["A"])], { hoyISO: HOY }).ciclo).toEqual(["A"]);
  });
});

describe("planificarCronograma: lo que ingresó el usuario manda", () => {
  it("respeta la duración ingresada y la marca de estimada", () => {
    const r = planificarCronograma(
      [n("A", 7, [], { duracionEstimada: false }), n("B", 4, ["A"], { duracionEstimada: true })],
      { hoyISO: HOY },
    );
    const t = porId(r.tareas);
    expect(t.A.duracionDias).toBe(7);
    expect(t.A.duracionEstimada).toBe(false);
    expect(t.B.duracionDias).toBe(4);
    expect(t.B.duracionEstimada).toBe(true);
  });

  it("un inicio fijado por el usuario es una fecha mínima de comienzo", () => {
    const inicio = new Date("2027-01-11T12:00:00.000Z"); // lunes
    const r = planificarCronograma([n("A", 2, [], { inicioEstimado: inicio, inicioManual: true })], { hoyISO: HOY });
    expect(iso(r.tareas[0].inicioEstimado)).toBe("2027-01-11");
    expect(iso(r.tareas[0].terminoEstimado)).toBe("2027-01-12");
  });

  it("un inicio que cae en feriado se corre al siguiente día hábil", () => {
    const inicio = new Date("2026-12-25T12:00:00.000Z");
    const r = planificarCronograma([n("A", 1, [], { inicioEstimado: inicio, inicioManual: true })], { hoyISO: HOY });
    expect(iso(r.tareas[0].inicioEstimado)).toBe("2026-12-28");
  });

  it("las fechas calculadas por el sistema (inicioManual false) se recalculan al cambiar una duración", () => {
    const antes = planificarCronograma([n("A", 2), n("B", 2, ["A"])], { hoyISO: HOY });
    const alargada = antes.tareas.map((t) => (t.tareaId === "A" ? { ...t, duracionDias: 4 } : t));
    const despues = planificarCronograma(alargada, { hoyISO: HOY });
    expect(iso(porId(despues.tareas).B.inicioEstimado)).toBe("2026-12-28"); // 21-24 dic y salta Navidad
    const acortada = despues.tareas.map((t) => (t.tareaId === "A" ? { ...t, duracionDias: 1 } : t));
    expect(iso(porId(planificarCronograma(acortada, { hoyISO: HOY }).tareas).B.inicioEstimado)).toBe("2026-12-22");
  });

  it("el inicio de la obra queda fijado: volver a planificar otro día no corre el cronograma", () => {
    const hoy = planificarCronograma([n("A", 3), n("B", 2, ["A"])], { hoyISO: HOY });
    const manana = planificarCronograma(hoy.tareas, { hoyISO: "2026-12-23" });
    expect(iso(manana.tareas[0].inicioEstimado)).toBe("2026-12-21");
    expect(iso(manana.tareas[1].inicioEstimado)).toBe("2026-12-24");
  });

  it("lee fechas guardadas como Timestamp de Firestore o como texto", () => {
    const comoTimestamp = { toDate: () => new Date("2027-01-11T12:00:00.000Z") };
    const r = planificarCronograma(
      [
        n("A", 1, [], { inicioEstimado: comoTimestamp as unknown as Date, inicioManual: true }),
        n("B", 1, [], { inicioEstimado: "2027-01-12" as unknown as Date, inicioManual: true }),
      ],
      { hoyISO: HOY },
    );
    const t = porId(r.tareas);
    expect(iso(t.A.inicioEstimado)).toBe("2027-01-11");
    expect(iso(t.B.inicioEstimado)).toBe("2027-01-12");
  });

  it("avisa cuando la obra termina fuera de los años con feriados cargados", () => {
    const r = planificarCronograma([n("A", 400)], { hoyISO: HOY });
    expect(r.calendarioInsuficiente).toBe(true);
    expect(planificarCronograma([n("A", 3)], { hoyISO: HOY }).calendarioInsuficiente).toBe(false);
  });
});

describe("nodosDesdePartidas: importación desde el presupuesto", () => {
  const partidas = [
    { id: "p1", codigo: "1.1", cantidad: 100, avancePct: 0 },
    { id: "p2", codigo: "1.2", cantidad: 25, avancePct: 30 },
    { id: "p3", codigo: "1.3", cantidad: 2 },
  ];

  it("no inventa duraciones: 1 día por tarea y marcada como estimada (antes: cantidad ÷ 10)", () => {
    const nodos = nodosDesdePartidas(partidas, { hoyISO: HOY });
    expect(nodos.map((x) => x.duracionDias)).toEqual([1, 1, 1]);
    expect(nodos.every((x) => x.duracionEstimada === true)).toBe(true);
  });

  it("los enlaces del borrador quedan marcados como supuestos", () => {
    const nodos = nodosDesdePartidas(partidas, { hoyISO: HOY });
    expect(nodos[1].vinculos).toEqual([{ predecesora: "1.1", tipo: "FC", desfase: 0, supuesto: true }]);
  });

  it("calcula fechas distintas y en días hábiles (no todas parten hoy)", () => {
    const nodos = nodosDesdePartidas(partidas, { hoyISO: "2026-12-23" });
    // miércoles 23, jueves 24 y lunes 28 (25 es Navidad)
    expect(nodos.map((x) => iso(x.inicioEstimado))).toEqual(["2026-12-23", "2026-12-24", "2026-12-28"]);
  });

  it("dos partidas con el mismo código o sin código son dos tareas, sin círculos", () => {
    const nodos = nodosDesdePartidas(
      [
        { id: "a", codigo: "1.1", cantidad: 1 },
        { id: "b", codigo: "1.1", cantidad: 1 },
        { id: "c", codigo: "", cantidad: 1 },
      ],
      { hoyISO: HOY },
    );
    expect(nodos.map((x) => x.tareaId)).toEqual(["1.1", "b", "c"]);
    expect(planificarCronograma(nodos, { hoyISO: HOY }).ciclo).toEqual([]);
  });

  it("sigue el orden de los códigos, no el de los ids internos", () => {
    const nodos = nodosDesdePartidas(
      [
        { id: "a", codigo: "1.10", cantidad: 1 },
        { id: "b", codigo: "1.2", cantidad: 1 },
      ],
      { hoyISO: HOY },
    );
    expect(nodos.map((x) => x.tareaId)).toEqual(["1.2", "1.10"]);
  });

  it("conserva el avance de la partida y encadena las dependencias", () => {
    const nodos = nodosDesdePartidas(partidas, { hoyISO: HOY });
    expect(nodos[1].avanceReal).toBe(30);
    expect(nodos[0].predecesoras).toEqual([]);
    expect(nodos[2].predecesoras).toEqual(["1.2"]);
  });
});

describe("aplicarAvanceDesdePartidas: el parte diario mueve el avance de la tarea", () => {
  const tareas = [n("t1", 3, [], { partidaId: "p1", avanceReal: 10 }), n("t2", 3, [], { partidaId: "p2", avanceReal: 40 })];

  it("toma el avance acumulado de la partida cuando es mayor que cero", () => {
    const r = aplicarAvanceDesdePartidas(tareas, [{ id: "p1", avancePct: 62.4 }]);
    expect(r[0].avanceReal).toBe(62);
  });

  it("no pisa el avance manual si la partida aún no tiene avance, y tope 100", () => {
    const r = aplicarAvanceDesdePartidas(tareas, [{ id: "p2", avancePct: 0 }, { id: "p1", avancePct: 140 }]);
    expect(r[0].avanceReal).toBe(100);
    expect(r[1].avanceReal).toBe(40);
  });

  it("no toca tareas sin partida coincidente", () => {
    expect(aplicarAvanceDesdePartidas(tareas, [{ id: "otra", avancePct: 90 }])).toEqual(tareas);
  });
});

describe("costoDelAtraso: sin montos inventados", () => {
  it("sin gasto general diario real no devuelve monto", () => {
    expect(costoDelAtraso(5, undefined)).toBeNull();
    expect(costoDelAtraso(5, 0)).toBeNull();
    expect(costoDelAtraso(5, Number.NaN)).toBeNull();
  });
  it("con gasto general diario real multiplica por los días de atraso", () => {
    expect(costoDelAtraso(3, 200_000)).toBe(600_000);
    expect(costoDelAtraso(0, 200_000)).toBe(0);
  });
});
