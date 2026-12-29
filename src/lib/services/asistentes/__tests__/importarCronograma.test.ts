import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import { aNodosGantt, construirPrevia } from "@/lib/domain/asistentes/lookahead/importacion";

const cargar = vi.fn();
const guardar = vi.fn();
vi.mock("@/lib/utils/authFetch", () => ({ authFetch: vi.fn(), mensajeDeError: vi.fn() }));
vi.mock("@/lib/services/estadoHerramientaService", () => ({
  estadoHerramientaService: { cargar: (...a: unknown[]) => cargar(...a), guardar: (...a: unknown[]) => guardar(...a) },
}));
import { importarCronogramaAProgramacion } from "../lookaheadClient";

beforeEach(() => {
  cargar.mockResolvedValue({ estado: null });
  guardar.mockReset().mockResolvedValue({});
});

describe("importar un Excel de Project a Programación", () => {
  it("Programación queda con las MISMAS fechas del archivo (antes los fines de semana se sumaban dos veces)", async () => {
    // Fechas como las calcula Project: 10 días hábiles, y CC+2 sobre la primera.
    const previa = construirPrevia([
      ["Id", "Nombre", "Duración", "Inicio", "Fin", "Predecesoras"],
      ["1", "Excavación", "10 días", "04-01-2027", "15-01-2027", ""],
      ["2", "Moldaje", "5 días", "06-01-2027", "12-01-2027", "1CC+2 días"],
      ["3", "Hormigón", "3 días", "18-01-2027", "20-01-2027", "1;2"],
      ["4", "Entrega", "0 días", "20-01-2027", "20-01-2027", "3"],
    ]);
    await importarCronogramaAProgramacion("obra-1", aNodosGantt(previa.validas), { reemplazar: false, archivo: "x.xlsx", semanaLaboral: previa.semanaLaboral });
    const data = guardar.mock.calls[0][2] as { tareas: NodoGantt[]; curvaS: { fecha: Date; avancePct: number }[]; semanaLaboral: number };
    const dia = (d?: Date) => d?.toISOString().slice(0, 10);
    expect(data.tareas.map((t) => [t.tareaId, dia(t.inicioEstimado), dia(t.terminoEstimado), t.duracionDias])).toEqual([
      ["1", "2027-01-04", "2027-01-15", 10],
      ["2", "2027-01-06", "2027-01-12", 5],
      ["3", "2027-01-18", "2027-01-20", 3],
      ["4", "2027-01-20", "2027-01-20", 0],
    ]);
    expect(data.tareas.map((t) => t.inicioManual)).toEqual([undefined, false, false, false]);
    expect([dia(data.curvaS.at(-1)!.fecha), data.curvaS.at(-1)!.avancePct, data.semanaLaboral]).toEqual(["2027-01-20", 100, 5]);
  });
});
