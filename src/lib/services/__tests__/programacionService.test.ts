import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const fs = vi.hoisted(() => ({
  cronograma: [] as { id: string; data: () => Record<string, unknown> }[],
  docs: {} as Record<string, Record<string, unknown> | undefined>,
  batchSet: vi.fn(),
  batchUpdate: vi.fn(),
  batchCommit: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  cargarItems: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...segs: string[]) => ({ _path: segs.join("/") }),
  doc: (ref: { _path?: string } | unknown, ...segs: string[]) =>
    segs.length
      ? { _path: segs.join("/"), id: segs[segs.length - 1] }
      : { _path: `${(ref as { _path?: string })._path}/nuevo`, id: `nuevo${Math.random().toString(36).slice(2, 6)}` },
  getDocs: async () => ({
    empty: fs.cronograma.length === 0,
    size: fs.cronograma.length,
    docs: fs.cronograma,
    forEach: (cb: (d: unknown) => void) => fs.cronograma.forEach(cb),
  }),
  getDoc: async (ref: { _path: string }) => {
    const d = fs.docs[ref._path];
    return { exists: () => d !== undefined, data: () => d };
  },
  writeBatch: () => ({ set: fs.batchSet, update: fs.batchUpdate, commit: fs.batchCommit }),
  serverTimestamp: () => "TS",
  setDoc: fs.setDoc,
  updateDoc: fs.updateDoc,
}));
vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("../itemizadoService", () => ({ cargarItemsDesdeCubicaciones: fs.cargarItems }));

import {
  sumarDiasHabiles,
  diasHabilesEntre,
  crearTareaGantt,
  generarCronogramaDesdeItemizado,
  recalcularFechas,
  fijarLineaBase,
  calcularDesviacionDias,
  actualizarAvanceReal,
} from "../programacionService";
import type { TareaGantt } from "@/types/programacion";

const tarea = (over: Record<string, unknown> = {}) =>
  ({
    id: "t",
    fechaInicioPlanificada: "2026-11-02",
    fechaFinPlanificada: "2026-11-06",
    predecesoras: [],
    avanceCalculado: 0,
    ...over,
  }) as unknown as TareaGantt;

const cargar = (ts: TareaGantt[]) => {
  fs.cronograma = ts.map((t) => ({ id: t.id, data: () => ({ ...t }) }));
};

beforeEach(() => {
  vi.clearAllMocks();
  fs.cronograma = [];
  fs.docs = {};
  fs.batchCommit.mockResolvedValue(undefined);
});

// 2026-11-02 es lunes
describe("sumarDiasHabiles", () => {
  it("suma días hábiles saltando fines de semana", () => {
    expect(sumarDiasHabiles("2026-11-02", 1)).toBe("2026-11-03");
    expect(sumarDiasHabiles("2026-11-06", 1)).toBe("2026-11-09"); // viernes → lunes
    expect(sumarDiasHabiles("2026-11-02", 5)).toBe("2026-11-09");
    expect(sumarDiasHabiles("2026-11-05", 10)).toBe("2026-11-19");
  });

  it("con 0 días mueve un fin de semana al lunes y deja un hábil igual", () => {
    expect(sumarDiasHabiles("2026-11-07", 0)).toBe("2026-11-09"); // sábado
    expect(sumarDiasHabiles("2026-11-08", 0)).toBe("2026-11-09"); // domingo
    expect(sumarDiasHabiles("2026-11-04", 0)).toBe("2026-11-04");
  });

  it("resta días hábiles con valores negativos", () => {
    expect(sumarDiasHabiles("2026-11-09", -1)).toBe("2026-11-06"); // lunes → viernes
    expect(sumarDiasHabiles("2026-11-09", -5)).toBe("2026-11-02");
  });
});

describe("días hábiles de Chile en el servicio de cronograma", () => {
  it("sumarDiasHabiles salta los feriados legales (Navidad 2026 cae viernes)", () => {
    expect(sumarDiasHabiles("2026-12-24", 1)).toBe("2026-12-28");
    expect(sumarDiasHabiles("2026-05-20", 1)).toBe("2026-05-22"); // 21-may Glorias Navales
  });

  it("diasHabilesEntre no cuenta los feriados", () => {
    expect(diasHabilesEntre("2026-12-24", "2026-12-28")).toBe(1);
  });
});

describe("diasHabilesEntre", () => {
  it("cuenta días hábiles transcurridos, excluyendo el inicio", () => {
    expect(diasHabilesEntre("2026-11-02", "2026-11-02")).toBe(0);
    expect(diasHabilesEntre("2026-11-02", "2026-11-06")).toBe(4);
    expect(diasHabilesEntre("2026-11-06", "2026-11-09")).toBe(1);
    expect(diasHabilesEntre("2026-11-02", "2026-11-16")).toBe(10);
  });

  it("es negativo si el fin es anterior al inicio", () => {
    expect(diasHabilesEntre("2026-11-09", "2026-11-02")).toBe(-5);
  });

  it("es el inverso de sumarDiasHabiles", () => {
    for (const n of [1, 3, 7, 12]) {
      expect(diasHabilesEntre("2026-11-03", sumarDiasHabiles("2026-11-03", n))).toBe(n);
    }
  });
});

describe("crearTareaGantt", () => {
  it("calcula el avance inicial desde la partida enlazada, con tope de 100", async () => {
    fs.docs["proyectos/p1/presupuesto_partidas/pa1"] = { cantidad: 200, cantidadEjecutada: 50 };
    await crearTareaGantt("org", "p1", { partidaId: "pa1", nombre: "x" } as never);
    expect(fs.setDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ avanceCalculado: 25, proyectoId: "p1" }),
    );

    fs.docs["proyectos/p1/presupuesto_partidas/pa2"] = { cantidad: 10, cantidadEjecutada: 30 };
    await crearTareaGantt("org", "p1", { partidaId: "pa2", nombre: "x" } as never);
    expect(fs.setDoc).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ avanceCalculado: 100 }),
    );
  });

  it("sin partida o con partida inexistente o sin cantidad, el avance es 0", async () => {
    fs.docs["proyectos/p1/presupuesto_partidas/cero"] = { cantidad: 0, cantidadEjecutada: 5 };
    for (const partidaId of [undefined, "nada", "cero"]) {
      await crearTareaGantt("org", "p1", { partidaId, nombre: "x" } as never);
      expect(fs.setDoc).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ avanceCalculado: 0 }),
      );
    }
  });
});

describe("generarCronogramaDesdeItemizado", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-07T15:00:00Z")); // sábado
  });
  afterEach(() => vi.useRealTimers());

  it("no pisa un cronograma existente", async () => {
    cargar([tarea()]);
    const r = await generarCronogramaDesdeItemizado("org", "p1");
    expect(r).toEqual({ error: expect.stringMatching(/Ya existen 1 tareas/) });
    expect(fs.batchCommit).not.toHaveBeenCalled();
  });

  it("avisa si no hay ítems en el itemizado", async () => {
    fs.cargarItems.mockResolvedValue([]);
    expect(await generarCronogramaDesdeItemizado("org", "p1")).toEqual({
      error: expect.stringMatching(/No hay ítems/),
    });
    expect(fs.batchCommit).not.toHaveBeenCalled();
  });

  it("encadena una tarea por ítem, de 5 días hábiles, empezando el próximo día hábil", async () => {
    fs.cargarItems.mockResolvedValue([
      { filaId: "f1", descripcion: "Excavación" },
      { filaId: "f2", descripcion: "Fundación" },
    ]);
    const r = await generarCronogramaDesdeItemizado("org", "p1");
    expect(r).toEqual({ creadas: 2 });
    const [a, b] = fs.batchSet.mock.calls.map((c) => c[1]);
    // Hoy es sábado: arranca el lunes 9, termina el viernes 13
    expect(a).toMatchObject({
      nombre: "Excavación",
      partidaId: "f1",
      fechaInicioPlanificada: "2026-11-09",
      fechaFinPlanificada: "2026-11-13",
      predecesoras: [],
    });
    expect(b).toMatchObject({
      nombre: "Fundación",
      fechaInicioPlanificada: "2026-11-16",
      fechaFinPlanificada: "2026-11-20",
      predecesoras: [a.id],
    });
    expect(fs.batchCommit).toHaveBeenCalledTimes(1);
  });
});

describe("recalcularFechas", () => {
  it("no hace nada sin tareas", async () => {
    await recalcularFechas("org", "p1");
    expect(fs.batchCommit).not.toHaveBeenCalled();
  });

  it("empuja la sucesora que quedó antes de terminar su predecesora, conservando su duración", async () => {
    cargar([
      tarea({ id: "A", fechaInicioPlanificada: "2026-11-02", fechaFinPlanificada: "2026-11-13" }),
      tarea({ id: "B", fechaInicioPlanificada: "2026-11-09", fechaFinPlanificada: "2026-11-11", predecesoras: ["A"] }),
    ]);
    await recalcularFechas("org", "p1");
    expect(fs.batchUpdate).toHaveBeenCalledTimes(1);
    expect(fs.batchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "proyectos/p1/cronograma/B" }),
      expect.objectContaining({
        fechaInicioPlanificada: "2026-11-16", // lunes siguiente al fin de A (viernes 13)
        fechaFinPlanificada: "2026-11-18", // misma duración: 2 días hábiles
      }),
    );
  });

  it("propaga el empuje en cascada A → B → C", async () => {
    cargar([
      tarea({ id: "A", fechaInicioPlanificada: "2026-11-02", fechaFinPlanificada: "2026-11-13" }),
      tarea({ id: "B", fechaInicioPlanificada: "2026-11-09", fechaFinPlanificada: "2026-11-10", predecesoras: ["A"] }),
      tarea({ id: "C", fechaInicioPlanificada: "2026-11-11", fechaFinPlanificada: "2026-11-12", predecesoras: ["B"] }),
    ]);
    await recalcularFechas("org", "p1");
    const porId = Object.fromEntries(
      fs.batchUpdate.mock.calls.map((c) => [c[0]._path.split("/").pop(), c[1]]),
    );
    expect(porId.B).toMatchObject({ fechaInicioPlanificada: "2026-11-16", fechaFinPlanificada: "2026-11-17" });
    expect(porId.C).toMatchObject({ fechaInicioPlanificada: "2026-11-18", fechaFinPlanificada: "2026-11-19" });
  });

  it("resuelve bien aunque las tareas lleguen en desorden (orden topológico)", async () => {
    cargar([
      tarea({ id: "C", fechaInicioPlanificada: "2026-11-11", fechaFinPlanificada: "2026-11-12", predecesoras: ["B"] }),
      tarea({ id: "B", fechaInicioPlanificada: "2026-11-09", fechaFinPlanificada: "2026-11-10", predecesoras: ["A"] }),
      tarea({ id: "A", fechaInicioPlanificada: "2026-11-02", fechaFinPlanificada: "2026-11-13" }),
    ]);
    await recalcularFechas("org", "p1");
    const c = fs.batchUpdate.mock.calls.find((x) => x[0]._path.endsWith("/C"));
    expect(c?.[1]).toMatchObject({ fechaInicioPlanificada: "2026-11-18" });
  });

  it("usa la fecha de fin REAL de la predecesora cuando existe", async () => {
    cargar([
      tarea({ id: "A", fechaFinPlanificada: "2026-11-06", fechaFinReal: "2026-11-10" }),
      tarea({ id: "B", fechaInicioPlanificada: "2026-11-09", fechaFinPlanificada: "2026-11-09", predecesoras: ["A"] }),
    ]);
    await recalcularFechas("org", "p1");
    expect(fs.batchUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ fechaInicioPlanificada: "2026-11-11" }),
    );
  });

  it("con varias predecesoras manda la que termina más tarde", async () => {
    cargar([
      tarea({ id: "A", fechaFinPlanificada: "2026-11-06" }),
      tarea({ id: "X", fechaFinPlanificada: "2026-11-20" }),
      tarea({ id: "B", fechaInicioPlanificada: "2026-11-09", fechaFinPlanificada: "2026-11-09", predecesoras: ["A", "X"] }),
    ]);
    await recalcularFechas("org", "p1");
    expect(fs.batchUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ fechaInicioPlanificada: "2026-11-23" }),
    );
  });

  it("no mueve una tarea que ya está en fecha ni adelanta las que van holgadas", async () => {
    cargar([
      tarea({ id: "A", fechaFinPlanificada: "2026-11-06" }),
      tarea({ id: "B", fechaInicioPlanificada: "2026-11-23", fechaFinPlanificada: "2026-11-25", predecesoras: ["A"] }),
    ]);
    await recalcularFechas("org", "p1");
    expect(fs.batchCommit).not.toHaveBeenCalled();
  });

  it("ignora predecesoras que ya no existen", async () => {
    cargar([tarea({ id: "B", predecesoras: ["borrada"] })]);
    await recalcularFechas("org", "p1");
    expect(fs.batchCommit).not.toHaveBeenCalled();
  });

  it("detecta referencias circulares y no escribe nada", async () => {
    cargar([tarea({ id: "A", predecesoras: ["B"] }), tarea({ id: "B", predecesoras: ["A"] })]);
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(recalcularFechas("org", "p1")).rejects.toThrow(/Referencia circular/);
    expect(fs.batchCommit).not.toHaveBeenCalled();
    err.mockRestore();
  });

  it("una tarea que depende de sí misma también es un ciclo", async () => {
    cargar([tarea({ id: "A", predecesoras: ["A"] })]);
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(recalcularFechas("org", "p1")).rejects.toThrow(/circular/);
    err.mockRestore();
  });
});

describe("fijarLineaBase", () => {
  it("copia las fechas planificadas actuales a la línea base de cada tarea", async () => {
    cargar([tarea({ id: "A" }), tarea({ id: "B", fechaInicioPlanificada: "2026-11-09", fechaFinPlanificada: "2026-11-10" })]);
    await fijarLineaBase("org", "p1");
    expect(fs.batchUpdate).toHaveBeenCalledTimes(2);
    expect(fs.batchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ _path: "proyectos/p1/cronograma/B" }),
      expect.objectContaining({ fechaInicioLineaBase: "2026-11-09", fechaFinLineaBase: "2026-11-10" }),
    );
    expect(fs.batchCommit).toHaveBeenCalled();
  });

  it("sin tareas no escribe", async () => {
    await fijarLineaBase("org", "p1");
    expect(fs.batchCommit).not.toHaveBeenCalled();
  });
});

describe("calcularDesviacionDias", () => {
  it("sin línea base no hay desviación", () => {
    expect(calcularDesviacionDias(tarea())).toBe(0);
  });

  it("tarea en curso: fin planificado actual contra la línea base (positivo = atraso)", () => {
    expect(
      calcularDesviacionDias(tarea({ fechaFinLineaBase: "2026-11-06", fechaFinPlanificada: "2026-11-11" })),
    ).toBe(3);
    expect(
      calcularDesviacionDias(tarea({ fechaFinLineaBase: "2026-11-11", fechaFinPlanificada: "2026-11-06" })),
    ).toBe(-3);
  });

  it("tarea terminada: fin real contra la línea base", () => {
    expect(
      calcularDesviacionDias(
        tarea({
          fechaFinLineaBase: "2026-11-06",
          fechaFinPlanificada: "2026-11-06",
          fechaFinReal: "2026-11-10",
          avanceCalculado: 100,
        }),
      ),
    ).toBe(2);
  });
});

describe("actualizarAvanceReal", () => {
  const ruta = "proyectos/p1/cronograma/t1";

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-10T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("no hace nada si la tarea no existe", async () => {
    await actualizarAvanceReal("p1", "t1", 50);
    expect(fs.updateDoc).not.toHaveBeenCalled();
  });

  it("al empezar fija la fecha de inicio real", async () => {
    fs.docs[ruta] = { avanceCalculado: 0 };
    await actualizarAvanceReal("p1", "t1", 20);
    expect(fs.updateDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ avanceCalculado: 20, fechaInicioReal: "2026-11-10" }),
    );
    expect(fs.updateDoc.mock.calls[0][1]).not.toHaveProperty("fechaFinReal");
  });

  it("al llegar a 100 fija la fecha de fin real, una sola vez", async () => {
    fs.docs[ruta] = { fechaInicioReal: "2026-11-02" };
    await actualizarAvanceReal("p1", "t1", 100);
    expect(fs.updateDoc).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ fechaFinReal: "2026-11-10" }),
    );

    fs.docs[ruta] = { fechaInicioReal: "2026-11-02", fechaFinReal: "2026-11-05" };
    await actualizarAvanceReal("p1", "t1", 100);
    expect(fs.updateDoc.mock.calls[1][1]).not.toHaveProperty("fechaFinReal");
  });

  it("si el avance baja de 100 se quita el fin real", async () => {
    fs.docs[ruta] = { fechaInicioReal: "2026-11-02", fechaFinReal: "2026-11-05" };
    await actualizarAvanceReal("p1", "t1", 80);
    expect(fs.updateDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ avanceCalculado: 80, fechaFinReal: "" }),
    );
  });

  it("con avance 0 no inventa fecha de inicio", async () => {
    fs.docs[ruta] = {};
    await actualizarAvanceReal("p1", "t1", 0);
    expect(fs.updateDoc.mock.calls[0][1]).not.toHaveProperty("fechaInicioReal");
  });
});
