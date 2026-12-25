import { describe, it, expect } from "vitest";
import { calcularRutaCritica, simularEfectoDomino, type NodoGantt } from "../timelineEngine";

const n = (tareaId: string, duracionDias: number, predecesoras: string[] = []): NodoGantt => ({
  tareaId,
  partidaId: tareaId,
  duracionDias,
  predecesoras,
  recursos: [],
  avanceReal: 0,
  holgura: 0, // la importación dejaba todo en 0
});
const HOY = "2026-12-21";
// A(5) -> B(3) -> D(1)   y   A(5) -> C(1) -> D(1)
const red = [n("A", 5), n("B", 3, ["A"]), n("C", 1, ["A"]), n("D", 1, ["B", "C"])];

describe("calcularRutaCritica (pantalla Programación)", () => {
  it("no marca todo como crítico: solo el camino sin holgura", () => {
    const r = calcularRutaCritica(red, { hoyISO: HOY });
    expect(r.rutaCritica).toEqual(["A", "B", "D"]);
  });

  it("la duración total es el camino más largo en días hábiles, no la suma", () => {
    const r = calcularRutaCritica(red, { hoyISO: HOY });
    expect(r.duracionTotal).toBe(9);
    expect(red.reduce((s, t) => s + t.duracionDias, 0)).toBe(10); // la suma antigua daba 10
  });

  it("lista las tareas atrasadas: terminaban antes de hoy y no están al 100%", () => {
    const inicio = new Date("2026-12-01T12:00:00.000Z");
    const r = calcularRutaCritica(
      [
        { ...n("A", 2), inicioEstimado: inicio, inicioManual: true },
        { ...n("B", 2), inicioEstimado: inicio, inicioManual: true, avanceReal: 100 },
        { ...n("C", 2), inicioEstimado: new Date("2027-01-19T12:00:00.000Z"), inicioManual: true },
      ],
      { hoyISO: "2027-01-20" },
    );
    expect(r.tareasAtrasadas).toEqual(["A"]);
  });
});

describe("simularEfectoDomino: atraso real, sin monto fijo", () => {
  it("un atraso en una tarea crítica corre el término de la obra y arrastra a las sucesoras", () => {
    const r = simularEfectoDomino(red, "A", 2, { hoyISO: HOY });
    expect(r.diasAtrasoTermino).toBe(2);
    expect(r.tareasImpactadas.map((t) => t.tareaId).sort()).toEqual(["B", "C", "D"]);
    expect(r.tareasImpactadas.find((t) => t.tareaId === "D")?.diasAtraso).toBe(2);
  });

  it("un atraso dentro de la holgura no mueve el término de la obra", () => {
    const r = simularEfectoDomino(red, "C", 2, { hoyISO: HOY });
    expect(r.diasAtrasoTermino).toBe(0);
    expect(r.tareasImpactadas).toEqual([]);
  });

  it("sin gasto general diario real NO inventa un monto (antes: $150.000 por día)", () => {
    const r = simularEfectoDomino(red, "A", 4, { hoyISO: HOY });
    expect(r.impactoCostoTotal).toBeNull();
    expect(r.impactoCostoTotal).not.toBe(150_000 * 4);
  });

  it("con gasto general diario real valoriza solo los días que atrasan el término", () => {
    expect(simularEfectoDomino(red, "A", 3, { hoyISO: HOY, costoDiarioGG: 200_000 }).impactoCostoTotal).toBe(600_000);
    expect(simularEfectoDomino(red, "C", 2, { hoyISO: HOY, costoDiarioGG: 200_000 }).impactoCostoTotal).toBe(0);
  });

  it("entrega la programación resultante para poder confirmar la replanificación", () => {
    const r = simularEfectoDomino(red, "A", 2, { hoyISO: HOY });
    expect(r.tareasResultantes.find((t) => t.tareaId === "A")?.duracionDias).toBe(7);
  });
});
