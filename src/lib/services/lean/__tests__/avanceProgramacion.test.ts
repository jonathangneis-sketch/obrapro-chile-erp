import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";

const h = vi.hoisted(() => {
  class ConflictoVersionError extends Error {}
  return {
    ConflictoVersionError,
    cargar: vi.fn(),
    guardar: vi.fn(),
    listPartidas: vi.fn(),
    getTareas: vi.fn(),
  };
});

vi.mock("@/lib/services/estadoHerramientaService", () => ({
  ConflictoVersionError: h.ConflictoVersionError,
  estadoHerramientaService: { cargar: h.cargar, guardar: h.guardar },
}));
vi.mock("@/lib/services/presupuestoMaestroService", () => ({
  presupuestoMaestroService: { listPartidas: h.listPartidas },
}));
vi.mock("@/lib/repositories/ProgramacionRepo", () => ({
  ProgramacionRepository: { getTareas: h.getTareas },
}));

import {
  actualizarAvanceEnProgramacion,
  conAvanceDeTarea,
  nombreTareaGantt,
  tareasParaVincular,
} from "../avanceProgramacion";

const nodo = (tareaId: string, extra: Partial<NodoGantt> = {}): NodoGantt => ({
  tareaId,
  partidaId: `par-${tareaId}`,
  duracionDias: 3,
  predecesoras: [],
  recursos: [],
  avanceReal: 0,
  holgura: 0,
  ...extra,
});

const estadoCon = (tareas: NodoGantt[], version = 7) => ({
  estado: { version, data: { tareas, semanaLaboral: 5, curvaS: [] } },
  origen: "remoto",
});

beforeEach(() => {
  vi.clearAllMocks();
  h.guardar.mockResolvedValue({});
  h.listPartidas.mockResolvedValue([]);
  h.getTareas.mockResolvedValue([]);
});

describe("conAvanceDeTarea", () => {
  it("cambia solo el avance de la tarea pedida, acotado a 0–100", () => {
    const tareas = [nodo("a"), nodo("b", { avanceReal: 10 })];
    const r = conAvanceDeTarea(tareas, "b", 140.4);
    expect(r?.[1].avanceReal).toBe(100);
    expect(r?.[0]).toBe(tareas[0]);
    expect(tareas[1].avanceReal).toBe(10);
  });

  it("null si la tarea no está o ya tiene ese avance", () => {
    expect(conAvanceDeTarea([nodo("a")], "z", 50)).toBeNull();
    expect(conAvanceDeTarea([nodo("a", { avanceReal: 50 })], "a", 50)).toBeNull();
  });
});

describe("nombreTareaGantt", () => {
  it("usa el nombre propio, luego la partida y al final el id", () => {
    const partidas = new Map([["par-b", { codigo: "2.1", descripcion: "Excavación" }]]);
    expect(nombreTareaGantt(nodo("a", { nombre: "Moldaje" }), partidas)).toBe("Moldaje");
    expect(nombreTareaGantt(nodo("b"), partidas)).toBe("2.1 Excavación");
    expect(nombreTareaGantt(nodo("c"), partidas)).toBe("par-c");
  });
});

describe("tareasParaVincular", () => {
  it("lista las tareas del Gantt de Programación con el nombre de su partida", async () => {
    h.cargar.mockResolvedValue(estadoCon([nodo("a"), nodo("b", { nombre: "Hormigonado" })]));
    h.listPartidas.mockResolvedValue([{ id: "par-a", codigo: "1.1", descripcion: "Trazado" }]);
    await expect(tareasParaVincular("org1", "p1")).resolves.toEqual([
      { id: "a", nombre: "1.1 Trazado" },
      { id: "b", nombre: "Hormigonado" },
    ]);
    expect(h.getTareas).not.toHaveBeenCalled();
  });

  it("si Programación no tiene tareas, usa la colección cronograma de obras antiguas", async () => {
    h.cargar.mockResolvedValue({ estado: null, origen: "ninguno" });
    h.getTareas.mockResolvedValue([{ id: "t1", nombre: "Radier" }, { id: "t2" }]);
    await expect(tareasParaVincular("org1", "p1")).resolves.toEqual([
      { id: "t1", nombre: "Radier" },
      { id: "t2", nombre: "t2" },
    ]);
  });

  it("si el presupuesto no se puede leer igual lista las tareas", async () => {
    h.cargar.mockResolvedValue(estadoCon([nodo("a")]));
    h.listPartidas.mockRejectedValue(new Error("sin permiso"));
    await expect(tareasParaVincular("org1", "p1")).resolves.toEqual([{ id: "a", nombre: "par-a" }]);
  });
});

describe("actualizarAvanceEnProgramacion", () => {
  it("guarda el avance en la tarea del Gantt con la versión leída y conserva el resto", async () => {
    h.cargar.mockResolvedValue(estadoCon([nodo("a"), nodo("b")], 7));
    await expect(actualizarAvanceEnProgramacion("p1", "b", 60)).resolves.toBe(true);
    expect(h.guardar).toHaveBeenCalledTimes(1);
    const [proyecto, herramienta, data, , opciones] = h.guardar.mock.calls[0];
    expect(proyecto).toBe("p1");
    expect(herramienta).toBe("programacion");
    expect(opciones).toEqual({ versionEsperada: 7 });
    expect(data.semanaLaboral).toBe(5);
    expect(data.tareas.map((t: NodoGantt) => t.avanceReal)).toEqual([0, 60]);
  });

  it("devuelve false sin guardar cuando la tarea no está en Programación", async () => {
    h.cargar.mockResolvedValue(estadoCon([nodo("a")]));
    await expect(actualizarAvanceEnProgramacion("p1", "vieja", 60)).resolves.toBe(false);
    expect(h.guardar).not.toHaveBeenCalled();
  });

  it("no guarda si el avance no cambió", async () => {
    h.cargar.mockResolvedValue(estadoCon([nodo("a", { avanceReal: 60 })]));
    await expect(actualizarAvanceEnProgramacion("p1", "a", 60)).resolves.toBe(true);
    expect(h.guardar).not.toHaveBeenCalled();
  });

  it("si otro cambio entró al mismo tiempo, relee y guarda sobre la versión nueva", async () => {
    h.cargar
      .mockResolvedValueOnce(estadoCon([nodo("a")], 7))
      .mockResolvedValueOnce(estadoCon([nodo("a"), nodo("nueva")], 8));
    h.guardar.mockRejectedValueOnce(new h.ConflictoVersionError("conflicto")).mockResolvedValueOnce({});
    await expect(actualizarAvanceEnProgramacion("p1", "a", 30)).resolves.toBe(true);
    expect(h.guardar).toHaveBeenCalledTimes(2);
    const [, , data, , opciones] = h.guardar.mock.calls[1];
    expect(opciones).toEqual({ versionEsperada: 8 });
    expect(data.tareas).toHaveLength(2);
  });

  it("un segundo conflicto se informa en vez de pisar el cambio ajeno", async () => {
    h.cargar.mockResolvedValue(estadoCon([nodo("a")], 7));
    h.guardar.mockRejectedValue(new h.ConflictoVersionError("conflicto"));
    await expect(actualizarAvanceEnProgramacion("p1", "a", 30)).rejects.toBeInstanceOf(
      h.ConflictoVersionError,
    );
  });
});
