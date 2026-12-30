// @vitest-environment jsdom
/** Monta la pantalla con la librería dhtmlx-gantt REAL: lo dibujado = lo calculado. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";

const cargar = vi.fn();
const guardar = vi.fn();
vi.mock("@/lib/services/estadoHerramientaService", () => ({
  estadoHerramientaService: { cargar: (...a: unknown[]) => cargar(...a), guardar: (...a: unknown[]) => guardar(...a) },
}));
const listPartidas = vi.fn();
vi.mock("@/lib/services/presupuestoMaestroService", () => ({
  presupuestoMaestroService: { listPartidas: (...a: unknown[]) => listPartidas(...a) },
}));
// Node toma el `main` (UMD) del paquete; el navegador usa este mismo archivo ES.
vi.mock("dhtmlx-gantt", () => import("../../../../node_modules/dhtmlx-gantt/codebase/dhtmlxgantt.es.js" as string));
vi.mock("next/dynamic", async () => {
  const { default: Real } = await import("../DhtmlxGantt");
  return { default: () => Real };
});

import GanttView from "../GanttView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Ayudas mínimas sobre react-dom (el repo no trae @testing-library/dom).
let raiz: Root | null = null;
const desmontar = () => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = "";
};
const waitFor = async (afirmar: () => void) => {
  for (let i = 0; ; i++) {
    try {
      return afirmar();
    } catch (e) {
      if (i > 60) throw e;
      await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    }
  }
};
const boton = (texto: string) => {
  const b = [...document.querySelectorAll("button")].filter((x) => x.textContent?.trim() === texto).at(-1);
  if (!b) throw new Error(`No está el botón «${texto}»`);
  return b;
};
const clic = (texto: string) => act(async () => { boton(texto).click(); });
const campo = (etiqueta: string) => {
  const l = [...document.querySelectorAll("label")].find((x) => x.textContent?.startsWith(etiqueta));
  const e = l ? document.getElementById(l.htmlFor) : document.querySelector(`[aria-label="${etiqueta}"]`);
  if (!e) throw new Error(`No está el campo «${etiqueta}»`);
  return e as HTMLInputElement;
};
const escribir = (etiqueta: string, valor: string) =>
  act(async () => {
    const e = campo(etiqueta);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(e, valor);
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
const texto = () => document.body.textContent ?? "";

const ts = (iso: string) => ({ toDate: () => new Date(`${iso}T12:00:00Z`) });
// Documento «antiguo»: sin vinculos, noAntesDe, semanaLaboral ni lineaBase.
const viejo = (tareaId: string, duracionDias: number, predecesoras: string[], inicio: string, extra = {}) => ({
  tareaId, partidaId: tareaId, duracionDias, predecesoras, recursos: [], avanceReal: 25, holgura: 0,
  inicioEstimado: ts(inicio), inicioManual: predecesoras.length === 0, ...extra,
});
const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

type G = (typeof import("dhtmlx-gantt"))["gantt"];
let g: G;
const montar = async (tareas: unknown[]) => {
  cargar.mockResolvedValue({ estado: { data: { tareas, curvaS: [] } }, origen: "remoto" });
  const caja = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caja);
  await act(async () => { raiz!.render(<GanttView projectId="obra-1" />); });
  g = (await import("dhtmlx-gantt")).gantt;
  await waitFor(() => expect(g.isTaskExists("A")).toBe(true));
};
const guardadas = async () => {
  await waitFor(() => expect(guardar).toHaveBeenCalled());
  return (guardar.mock.calls.at(-1)![2] as { tareas: NodoGantt[] }).tareas;
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  listPartidas.mockResolvedValue([{ id: "A", codigo: "1.1", descripcion: "Hormigón <b>", avancePct: 0 }]);
  guardar.mockReset().mockResolvedValue({});
});
afterEach(() => { desmontar(); vi.unstubAllGlobals(); });

// A: jueves 24-dic-2026, 3 días hábiles → 24, 28 y 29 (25 Navidad). B sigue: 30 y 31.
const RED = [viejo("A", 3, [], "2026-12-24"), viejo("B", 2, ["A"], "2026-12-30")];

describe("Gantt con la librería real", () => {
  it("la barra cubre hasta el último día hábil calculado, con feriado y fin de semana al medio", async () => {
    await montar(RED);
    const [a, b] = [g.getTask("A"), g.getTask("B")];
    expect([local(a.start_date!), local(a.end_date!)]).toEqual(["2026-12-24", "2026-12-30"]); // término exclusivo
    expect([a.inicio, a.termino, a.dias]).toEqual(["24-12-2026", "29-12-2026", "3"]);
    expect([local(b.start_date!), b.termino]).toEqual(["2026-12-30", "31-12-2026"]);
    expect(a.progress).toBe(0.25);
    expect(a.color).toBe("var(--status-error)");
    expect(g.getLinks().map((l) => [l.source, l.target, l.type])).toEqual([["A", "B", "0"]]);
    await waitFor(() => expect(g.getTask("A").text).toBe("1.1 Hormigón &lt;b&gt;"));
  });

  it("alargar la barra guarda días hábiles y corre a la sucesora", async () => {
    await montar(RED);
    await act(async () => {
      const a = g.getTask("A");
      a.end_date = new Date(2026, 11, 31); // hasta el miércoles 30
      g.updateTask("A");
    });
    const [a, b] = await guardadas();
    expect(a.duracionDias).toBe(4);
    expect(b.inicioEstimado!.toISOString().slice(0, 10)).toBe("2026-12-31");
  });

  it("borrar una flecha borra la dependencia", async () => {
    await montar(RED);
    await act(async () => { g.deleteLink(g.getLinks()[0].id!); });
    expect((await guardadas())[1].predecesoras).toEqual([]);
  });

  it("una flecha comienzo a comienzo se guarda como tal y una que cierra el círculo se rechaza", async () => {
    await montar([...RED, viejo("C", 1, [], "2026-12-24")]);
    await act(async () => { g.addLink({ id: "x", source: "B", target: "A", type: "0" }); });
    expect(g.getLinks()).toHaveLength(1);
    await act(async () => { g.addLink({ id: "y", source: "A", target: "C", type: "1" }); });
    expect((await guardadas())[2].vinculos).toEqual([{ predecesora: "A", tipo: "CC", desfase: 0 }]);
  });

  it("al reabrir lo guardado se ve igual", async () => {
    await montar(RED);
    await act(async () => { g.getTask("A").progress = 0.5; g.updateTask("A"); });
    const tareas = (await guardadas()).map((t) => ({
      ...t, inicioEstimado: { toDate: () => t.inicioEstimado }, terminoEstimado: { toDate: () => t.terminoEstimado },
    }));
    desmontar();
    await montar(tareas);
    expect([local(g.getTask("A").end_date!), g.getTask("A").progress]).toEqual(["2026-12-30", 0.5]);
    expect(g.getTask("B").termino).toBe("31-12-2026");
  });

  it("simular calcula el atraso y no guarda nada hasta confirmar", async () => {
    await montar(RED);
    await clic("Simular un atraso");
    expect(boton("Confirmar replanificación").disabled).toBe(true);
    await escribir("Días hábiles de atraso", "2");
    await clic("Calcular");
    expect(texto()).toMatch(/Atrasa la obra 2 días hábiles/);
    await waitFor(() => expect(g.getTask("A").dias).toBe("5"));
    expect(g.config.readonly).toBe(true);
    expect(guardar).not.toHaveBeenCalled();
    await clic("Confirmar replanificación");
    expect((await guardadas())[0].duracionDias).toBe(5);
  });

  it("con cronograma cargado, importar el presupuesto pide confirmación", async () => {
    await montar(RED);
    await clic("Importar presupuesto");
    expect(texto()).toMatch(/Reemplazar el cronograma/);
    expect(guardar).not.toHaveBeenCalled();
  });

  it("el panel de una tarea cambia tipo y desfase y rechaza datos malos", async () => {
    await montar(RED);
    await act(async () => { g.callEvent("onTaskDblClick", ["B", new MouseEvent("dblclick")]); });
    await escribir("Duración", "1.5");
    await clic("Guardar");
    expect(document.querySelector('[role="alert"]')?.textContent).toMatch(/enteros/);
    await escribir("Duración", "0");
    await escribir("Desfase en días de la predecesora 1", "2");
    await clic("Guardar");
    const b = (await guardadas())[1];
    expect([b.duracionDias, b.vinculos]).toEqual([0, [{ predecesora: "A", tipo: "FC", desfase: 2 }]]);
    // A termina el martes 29; dos días de espera → jueves 31.
    expect(b.terminoEstimado!.toISOString().slice(0, 10)).toBe("2026-12-31");
  });

  it("enlazar una tarea a su partida conserva el nombre y no toca fechas ni dependencias", async () => {
    await montar(RED);
    const elegir = (valor: string) =>
      act(async () => {
        const e = campo("Partida del presupuesto") as unknown as HTMLSelectElement;
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(e, valor);
        e.dispatchEvent(new Event("change", { bubbles: true }));
      });
    await act(async () => { g.callEvent("onTaskDblClick", ["B", new MouseEvent("dblclick")]); });
    await elegir("A");
    await clic("Guardar");
    const b = (await guardadas())[1];
    expect([b.partidaId, b.nombre, b.duracionDias, b.predecesoras]).toEqual(["A", "B", 2, ["A"]]);
  });
});
