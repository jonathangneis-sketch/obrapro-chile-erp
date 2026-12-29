// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { NodoGantt, TipoVinculo } from "@/lib/domain/programacion/timelineEngine";
import { planificarCronograma } from "@/lib/domain/programacion/planificador";
import { cronogramaAMspdi } from "../cronogramaMspdi";

const n = (tareaId: string, duracionDias: number, extra: Partial<NodoGantt> = {}): NodoGantt => ({
  tareaId, partidaId: tareaId, duracionDias, predecesoras: [], recursos: [], avanceReal: 0, holgura: 0, ...extra,
});
const { tareas } = planificarCronograma(
  [
    n("a", 5, { nombre: "Excavación <zanja> & \"entibación\"", avanceReal: 40 }),
    n("b", 3, { predecesoras: ["a"], vinculos: [{ predecesora: "a", tipo: "CC", desfase: 2 }] }),
    n("c", 2, { predecesoras: ["a", "b"], vinculos: [{ predecesora: "b", tipo: "FF", desfase: -1 }], duracionEstimada: true }),
    n("h", 0, { predecesoras: ["c"] }),
    n("d", 1, { predecesoras: ["c"], vinculos: [{ predecesora: "c", tipo: "CF", desfase: 1 }], inicioEstimado: new Date("2027-01-20T12:00:00Z"), inicioManual: true }),
  ],
  { hoyISO: "2027-01-04" },
);
const xml = cronogramaAMspdi({ nombreObra: "Obra de prueba", tareas, semana: 6, feriados: ["2027-01-01"], nombreDe: (t) => t.nombre ?? t.tareaId });
const doc = new DOMParser().parseFromString(xml, "application/xml");
const val = (e: Element | Document, tag: string) => e.getElementsByTagName(tag)[0]?.textContent ?? "";

/** Orden oficial de los elementos de Task que se escriben. */
const ORDEN = ["UID", "ID", "Name", "OutlineNumber", "OutlineLevel", "Start", "Finish", "Duration", "DurationFormat", "Estimated", "Milestone", "Summary", "Critical", "PercentComplete", "ConstraintType", "ConstraintDate", "PredecessorLink"];

describe("exportación a XML de Microsoft Project", () => {
  it("es XML válido, con el espacio de nombres y el orden del esquema", () => {
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.documentElement.namespaceURI).toBe("http://schemas.microsoft.com/project/2007");
    for (const t of Array.from(doc.getElementsByTagName("Task"))) {
      const posiciones = Array.from(t.children).map((c) => ORDEN.indexOf(c.tagName));
      expect(posiciones).not.toContain(-1);
      expect(posiciones).toEqual([...posiciones].sort((a, b) => a - b));
    }
  });

  it("valores que fija el esquema: 8 h por día, FF=0 FS=1 SF=2 SS=3 y desfase en décimas de minuto", () => {
    const [a, b, c, h, d] = Array.from(doc.getElementsByTagName("Task"));
    expect([val(a, "Name"), val(a, "Duration"), val(a, "PercentComplete")]).toEqual(["Excavación <zanja> & \"entibación\"", "PT40H0M0S", "40"]);
    expect([val(b, "Type"), val(b, "LinkLag"), val(b, "LagFormat")]).toEqual(["3", "9600", "7"]);
    expect(Array.from(c.getElementsByTagName("Type")).map((x) => x.textContent)).toEqual(["1", "0"]);
    expect([val(c, "Estimated"), val(c, "DurationFormat")]).toEqual(["1", "39"]);
    expect([val(h, "Milestone"), val(h, "Duration")]).toEqual(["1", "PT0H0M0S"]);
    expect([val(d, "Type"), val(d, "ConstraintType"), val(d, "ConstraintDate")]).toEqual(["2", "4", "2027-01-20T08:00:00"]);
  });

  it("calendario: domingo libre, sábado trabajado con 6 días y feriado como excepción", () => {
    const dias = Array.from(doc.getElementsByTagName("WeekDay")).map((w) => val(w, "DayWorking"));
    expect(dias).toEqual(["0", "1", "1", "1", "1", "1", "1"]);
    expect(val(doc.getElementsByTagName("Exception")[0], "FromDate")).toBe("2027-01-01T00:00:00");
  });

  it("ida y vuelta: releer el XML y recalcular da las mismas fechas", () => {
    const TIPOS: Record<string, TipoVinculo> = { "0": "FF", "1": "FC", "2": "CF", "3": "CC" };
    const leidas = Array.from(doc.getElementsByTagName("Task")).map((t): NodoGantt => {
      const enlaces = Array.from(t.getElementsByTagName("PredecessorLink"));
      const fijada = val(t, "ConstraintType") === "4";
      return n(val(t, "UID"), Number(/PT(\d+)H/.exec(val(t, "Duration"))![1]) / 8, {
        predecesoras: enlaces.map((e) => val(e, "PredecessorUID")),
        vinculos: enlaces.map((e) => ({ predecesora: val(e, "PredecessorUID"), tipo: TIPOS[val(e, "Type")], desfase: Number(val(e, "LinkLag")) / 4800 })),
        inicioEstimado: fijada ? new Date(`${val(t, "ConstraintDate").slice(0, 10)}T12:00:00Z`) : undefined,
        inicioManual: fijada,
      });
    });
    const f = (ts: NodoGantt[]) => ts.map((t) => [t.inicioEstimado, t.terminoEstimado, t.holgura]);
    const semana = 6;
    expect(f(planificarCronograma(leidas, { semana }).tareas)).toEqual(f(planificarCronograma(tareas, { semana }).tareas));
    const inicios = Array.from(doc.getElementsByTagName("Task")).map((t) => val(t, "Start").slice(0, 10));
    expect(inicios).toEqual(planificarCronograma(tareas, { semana }).tareas.map((t) => t.inicioEstimado!.toISOString().slice(0, 10)));
  });

  it("no exporta un cronograma con dependencias circulares", () => {
    const ciclo = [n("a", 1, { predecesoras: ["b"] }), n("b", 1, { predecesoras: ["a"] })];
    expect(() => cronogramaAMspdi({ nombreObra: "x", tareas: ciclo, semana: 5, feriados: [], nombreDe: (t) => t.tareaId })).toThrow();
  });
});
