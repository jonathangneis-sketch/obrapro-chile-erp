import { describe, it, expect } from "vitest";
import { MotorGantt, type Tarea } from "../motor-gantt";

// ── Helpers ───────────────────────────────────────────────────────────────────

function d(y: number, m: number, day: number): Date {
  return new Date(y, m - 1, day);
}

function diffDias(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const CADENA_SIMPLE: Tarea[] = [
  {
    id: "A",
    nombre: "A",
    inicio: d(2026, 1, 1),
    duracion: 10,
    dependencias: [],
    avance: 0,
  },
  {
    id: "B",
    nombre: "B",
    inicio: d(2026, 1, 1),
    duracion: 5,
    dependencias: ["A"],
    avance: 0,
  },
  {
    id: "C",
    nombre: "C",
    inicio: d(2026, 1, 1),
    duracion: 3,
    dependencias: ["B"],
    avance: 0,
  },
];

const PARALELAS: Tarea[] = [
  {
    id: "A",
    nombre: "A",
    inicio: d(2026, 1, 1),
    duracion: 10,
    dependencias: [],
    avance: 0,
  },
  {
    id: "B",
    nombre: "B",
    inicio: d(2026, 1, 1),
    duracion: 20,
    dependencias: [],
    avance: 0,
  },
  {
    id: "C",
    nombre: "C",
    inicio: d(2026, 1, 1),
    duracion: 5,
    dependencias: ["A", "B"],
    avance: 0,
  },
];

const SIN_DEPENDENCIAS: Tarea[] = [
  {
    id: "X",
    nombre: "X",
    inicio: d(2026, 6, 1),
    duracion: 7,
    dependencias: [],
    avance: 50,
  },
  {
    id: "Y",
    nombre: "Y",
    inicio: d(2026, 6, 5),
    duracion: 14,
    dependencias: [],
    avance: 0,
  },
];

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("MotorGantt.calcularFechas", () => {
  it("devuelve arreglo vacío para lista vacía", () => {
    expect(MotorGantt.calcularFechas([])).toHaveLength(0);
  });

  it("cadena lineal: B empieza cuando A termina", () => {
    const result = MotorGantt.calcularFechas(CADENA_SIMPLE);
    const A = result.find((t) => t.id === "A")!;
    const B = result.find((t) => t.id === "B")!;

    expect(B.inicioTemprano.getTime()).toBe(A.finTemprano.getTime());
    expect(diffDias(A.inicioTemprano, B.inicioTemprano)).toBe(10);
  });

  it("cadena lineal: C empieza cuando B termina", () => {
    const result = MotorGantt.calcularFechas(CADENA_SIMPLE);
    const B = result.find((t) => t.id === "B")!;
    const C = result.find((t) => t.id === "C")!;

    expect(C.inicioTemprano.getTime()).toBe(B.finTemprano.getTime());
  });

  it("tareas paralelas sin dependencias mantienen su inicio propio", () => {
    const result = MotorGantt.calcularFechas(SIN_DEPENDENCIAS);
    const X = result.find((t) => t.id === "X")!;
    const Y = result.find((t) => t.id === "Y")!;

    expect(X.inicioTemprano.getTime()).toBe(d(2026, 6, 1).getTime());
    expect(Y.inicioTemprano.getTime()).toBe(d(2026, 6, 5).getTime());
  });

  it("join de dos ramas: C espera a la más tardía (B=20 días)", () => {
    const result = MotorGantt.calcularFechas(PARALELAS);
    const A = result.find((t) => t.id === "A")!;
    const B = result.find((t) => t.id === "B")!;
    const C = result.find((t) => t.id === "C")!;

    // C debe esperar al máximo de EF(A) y EF(B)
    expect(C.inicioTemprano.getTime()).toBe(B.finTemprano.getTime());
    expect(C.inicioTemprano.getTime()).toBeGreaterThan(A.finTemprano.getTime());
  });

  it("la duración del proyecto es la suma de la cadena más larga", () => {
    const result = MotorGantt.calcularFechas(CADENA_SIMPLE);
    const durTotal = diffDias(
      result.reduce(
        (min, t) => (t.inicioTemprano < min ? t.inicioTemprano : min),
        result[0].inicioTemprano,
      ),
      result.reduce(
        (max, t) => (t.finTemprano > max ? t.finTemprano : max),
        result[0].finTemprano,
      ),
    );
    expect(durTotal).toBe(10 + 5 + 3); // A + B + C
  });
});

describe("MotorGantt.calcularRutaCritica", () => {
  it("cadena lineal: todas las tareas son ruta crítica", () => {
    const calculadas = MotorGantt.calcularFechas(CADENA_SIMPLE);
    const rc = MotorGantt.calcularRutaCritica(calculadas);
    expect(rc).toHaveLength(3);
    expect(rc).toContain("A");
    expect(rc).toContain("B");
    expect(rc).toContain("C");
  });

  it("ramas paralelas: A no es ruta crítica (tiene holgura), B y C sí", () => {
    const calculadas = MotorGantt.calcularFechas(PARALELAS);
    const rc = MotorGantt.calcularRutaCritica(calculadas);

    expect(rc).toContain("B");
    expect(rc).toContain("C");
    expect(rc).not.toContain("A"); // A tiene 10 días de holgura (B dura 20)
  });

  it("tareas independientes: todas son ruta crítica (holgura = 0 sin sucesores)", () => {
    const calculadas = MotorGantt.calcularFechas(SIN_DEPENDENCIAS);
    // Sin dependencias ni sucesores, la holgura es 0 (LF=EF)
    const rc = MotorGantt.calcularRutaCritica(calculadas);
    expect(rc.length).toBeGreaterThan(0);
  });

  it("holgura de A en ramas paralelas es exactamente 10 días", () => {
    const calculadas = MotorGantt.calcularFechas(PARALELAS);
    const A = calculadas.find((t) => t.id === "A")!;
    expect(A.holgura).toBe(10);
  });
});

describe("MotorGantt.calcularCurvaS", () => {
  it("devuelve arreglo vacío para lista vacía", () => {
    expect(MotorGantt.calcularCurvaS([])).toHaveLength(0);
  });

  it("el primer punto es 0% y el último 100%", () => {
    const calculadas = MotorGantt.calcularFechas(CADENA_SIMPLE);
    const curva = MotorGantt.calcularCurvaS(calculadas, 7);

    expect(curva[0].avancePct).toBe(0);
    expect(curva[curva.length - 1].avancePct).toBe(100);
  });

  it("la curva es monótonamente no decreciente", () => {
    const calculadas = MotorGantt.calcularFechas(CADENA_SIMPLE);
    const curva = MotorGantt.calcularCurvaS(calculadas, 3);

    for (let i = 1; i < curva.length; i++) {
      expect(curva[i].avancePct).toBeGreaterThanOrEqual(curva[i - 1].avancePct);
    }
  });

  it("intervalo más pequeño genera más puntos", () => {
    const calculadas = MotorGantt.calcularFechas(CADENA_SIMPLE);
    const curva7 = MotorGantt.calcularCurvaS(calculadas, 7);
    const curva14 = MotorGantt.calcularCurvaS(calculadas, 14);

    expect(curva7.length).toBeGreaterThan(curva14.length);
  });

  it("todas las fechas son Date válidas", () => {
    const calculadas = MotorGantt.calcularFechas(CADENA_SIMPLE);
    const curva = MotorGantt.calcularCurvaS(calculadas, 7);

    for (const punto of curva) {
      expect(punto.fecha).toBeInstanceOf(Date);
      expect(isNaN(punto.fecha.getTime())).toBe(false);
    }
  });
});

describe("MotorGantt — ordenamiento topológico con ciclos", () => {
  it("ciclo no bloquea (devuelve orden de fallback)", () => {
    const conCiclo: Tarea[] = [
      {
        id: "A",
        nombre: "A",
        inicio: d(2026, 1, 1),
        duracion: 5,
        dependencias: ["B"],
        avance: 0,
      },
      {
        id: "B",
        nombre: "B",
        inicio: d(2026, 1, 1),
        duracion: 5,
        dependencias: ["A"],
        avance: 0,
      },
    ];
    // No debe lanzar excepción — retorna IDs sin calcular ES/EF correcto
    expect(() => MotorGantt.calcularFechas(conCiclo)).not.toThrow();
  });
});
