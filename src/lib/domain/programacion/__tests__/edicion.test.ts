import { describe, expect, it } from "vitest";
import type { NodoGantt } from "../timelineEngine";
import { planificarCronograma } from "../planificador";
import {
  agregarVinculo,
  aplicarBarra,
  avancePorDuracion,
  barraParaDhtmlx,
  crearLineaBase,
  creaCiclo,
  eliminarTarea,
  isoLocal,
  leerLineaBase,
  quitarVinculo,
  tipoADhtmlx,
  tipoDesdeDhtmlx,
  variacionTermino,
} from "../edicion";

const n = (tareaId: string, duracionDias: number, predecesoras: string[] = [], extra: Partial<NodoGantt> = {}): NodoGantt => ({
  tareaId, partidaId: tareaId, duracionDias, predecesoras, recursos: [], avanceReal: 0, holgura: 0, ...extra,
});
const plan = (t: NodoGantt[]) => planificarCronograma(t, { hoyISO: "2027-01-04" }).tareas; // lunes
const dia = (d?: Date) => d?.toISOString().slice(0, 10);

describe("barra ↔ días hábiles", () => {
  // 7 días hábiles desde el lunes 4: termina el martes 12.
  const [t] = plan([n("A", 7)]);

  it("dhtmlx recibe el término exclusivo: el día siguiente al último trabajado", () => {
    expect(barraParaDhtmlx(t)).toEqual({ start_date: "2027-01-04", end_date: "2027-01-13" });
    expect(barraParaDhtmlx(n("X", 1))).toBeNull();
  });

  it("mover conserva los días hábiles y fija el inicio", () => {
    const m = aplicarBarra(t, { inicio: "2027-01-06", finExclusivo: "2027-01-15" });
    expect([m.duracionDias, m.inicioManual, m.noAntesDe]).toEqual([7, true, "2027-01-06"]);
    expect(dia(plan([m])[0].terminoEstimado)).toBe("2027-01-14"); // 6,7,8,11,12,13,14
  });

  it("mover a un sábado la deja el lunes", () => {
    expect(aplicarBarra(t, { inicio: "2027-01-09", finExclusivo: "2027-01-18" }).noAntesDe).toBe("2027-01-11");
  });

  it("estirar el término cuenta días hábiles, no corridos", () => {
    const m = aplicarBarra({ ...t, duracionEstimada: true }, { inicio: "2027-01-04", finExclusivo: "2027-01-19" }); // hasta el lunes 18
    expect([m.duracionDias, m.duracionEstimada]).toEqual([11, false]);
  });

  it("solo cambiar el avance no toca fechas", () => {
    expect(aplicarBarra(t, { inicio: "2027-01-04", finExclusivo: "2027-01-13" })).toBe(t);
  });

  it("lee el día correcto aunque el cambio de hora deje 23:00 o 01:00", () => {
    expect(isoLocal(new Date(2026, 8, 6, 1, 0))).toBe("2026-09-06");
    expect(isoLocal(new Date(2026, 3, 4, 23, 0))).toBe("2026-04-05");
  });
});

describe("enlaces", () => {
  const red = [n("A", 1), n("B", 1, ["A"]), n("C", 1, ["B"])];
  it("rechaza ciclos directos, indirectos y consigo misma", () => {
    expect(creaCiclo(red, "C", "A")).toBe(true);
    expect(creaCiclo(red, "A", "A")).toBe(true);
    expect(creaCiclo(red, "A", "C")).toBe(false);
  });
  it("conserva el tipo dibujado y borra el enlace completo", () => {
    const con = agregarVinculo(red, "A", "C", "CC", 2);
    expect(con[2].predecesoras).toEqual(["B", "A"]);
    expect(con[2].vinculos).toEqual([
      { predecesora: "B", tipo: "FC", desfase: 0 },
      { predecesora: "A", tipo: "CC", desfase: 2 },
    ]);
    const sin = quitarVinculo(con, "A", "C");
    expect([sin[2].predecesoras, sin[2].vinculos?.length]).toEqual([["B"], 1]);
  });
  it("tipos de dhtmlx: 0 FC, 1 CC, 2 FF, 3 CF", () => {
    expect((["FC", "CC", "FF", "CF"] as const).map(tipoADhtmlx)).toEqual(["0", "1", "2", "3"]);
    expect([0, "1", 2, "3", undefined].map(tipoDesdeDhtmlx)).toEqual(["FC", "CC", "FF", "CF", "FC"]);
  });
  it("eliminar una tarea quita también sus enlaces", () => {
    const r = eliminarTarea(red, "B");
    expect(r.map((t) => [t.tareaId, t.predecesoras])).toEqual([["A", []], ["C", []]]);
  });
});

describe("avance ponderado por duración", () => {
  it("suma de duración avanzada ÷ suma de duración", () => {
    // 10 días al 50 % + 5 días al 100 % + 5 días al 0 % = 10 de 20
    expect(avancePorDuracion([n("A", 10, [], { avanceReal: 50 }), n("B", 5, [], { avanceReal: 100 }), n("C", 5)])).toBe(50);
    expect(avancePorDuracion([n("H", 0)])).toBeNull();
  });
});

describe("línea base", () => {
  const original = plan([n("A", 5), n("B", 2, ["A"])]);
  const base = crearLineaBase(original, "2027-01-04");
  it("queda congelada y la variación es término actual menos término base", () => {
    const atrasada = plan(original.map((t) => (t.tareaId === "A" ? { ...t, duracionDias: 8 } : t)));
    const v = variacionTermino(atrasada, base);
    expect([v.porTarea.get("A"), v.porTarea.get("B"), v.obra]).toEqual([3, 3, 3]);
    expect(base.tareas[0].termino).toBe("2027-01-08");
    const adelantada = plan(original.map((t) => (t.tareaId === "A" ? { ...t, duracionDias: 4 } : t)));
    expect(variacionTermino(adelantada, base).obra).toBe(-1);
  });
  it("ignora una línea base guardada a medias", () => {
    expect(leerLineaBase(undefined)).toBeNull();
    expect(leerLineaBase({ fijadaEl: "2027-01-04", tareas: [{ tareaId: "A" }] })).toBeNull();
    expect(leerLineaBase(JSON.parse(JSON.stringify(base)))).toEqual(base);
  });
});
