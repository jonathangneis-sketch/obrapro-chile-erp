import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const listPartidas = vi.fn();
const cargar = vi.fn();
vi.mock("../presupuestoMaestroService", () => ({ presupuestoMaestroService: { listPartidas: (...a: unknown[]) => listPartidas(...a) } }));
vi.mock("../estadoHerramientaService", () => ({ estadoHerramientaService: { cargar: (...a: unknown[]) => cargar(...a) } }));

import { evmService } from "../evmService";

const partida = (id: string, subtotal: number, avancePct: number, costoIncurridoTotal = 0) =>
  ({ id, descripcion: `Partida ${id}`, subtotal, avancePct, costoIncurridoTotal });

const programacion = (data: unknown) => ({ estado: { data } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  cargar.mockResolvedValue({ estado: null });
});
afterEach(() => vi.useRealTimers());

describe("evmService.calcularKpis", () => {
  it("sin presupuesto lo dice explícitamente y no inventa números", async () => {
    listPartidas.mockResolvedValue([]);
    const k = await evmService.calcularKpis("p1");
    expect(k.sinPresupuesto).toBe(true);
    expect(k.sinProgramacion).toBe(true);
    expect([k.avanceReal, k.valorGanado, k.costoReal, k.presupuestoTotal]).toEqual([0, 0, 0, 0]);
    expect(k.spi).toBeNull();
    expect(k.cpi).toBeNull();
    expect(k.eac).toBeNull();
    expect(k.margenProyectadoPct).toBeNull();
  });

  it("valor ganado y avance ponderados por presupuesto", async () => {
    listPartidas.mockResolvedValue([partida("a", 600, 50), partida("b", 400, 25)]);
    const k = await evmService.calcularKpis("p1");
    expect(k.presupuestoTotal).toBe(1000);
    expect(k.valorGanado).toBe(400); // 600*0,5 + 400*0,25
    expect(k.avanceReal).toBe(40);
  });

  it("CPI, EAC y desviación al término", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 50, 625)]); // EV 500, AC 625 → CPI 0,8
    const k = await evmService.calcularKpis("p1");
    expect(k.cpi).toBe(0.8);
    expect(k.eac).toBe(1250); // 1000 / 0,8
    expect(k.desviacionCostoTermino).toBe(-250);
    expect(k.margenProyectadoPct).toBe(-25); // (1 - 1/0,8) * 100
  });

  it("sin costo incurrido no hay CPI ni proyección (no se divide por cero)", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 50, 0)]);
    const k = await evmService.calcularKpis("p1");
    expect(k.cpi).toBeNull();
    expect(k.eac).toBeNull();
    expect(k.desviacionCostoTermino).toBeNull();
  });

  it("SPI usa el último punto de la curva S planificada hasta hoy", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 30)]);
    cargar.mockResolvedValue(programacion({
      curvaS: [
        { fecha: "2026-08-01", avancePct: 80 },
        { fecha: "2026-05-01", avancePct: 20 },
        { fecha: "2026-06-01", avancePct: 60 },
      ],
    }));
    const k = await evmService.calcularKpis("p1");
    expect(k.sinProgramacion).toBe(false);
    expect(k.avancePlaneado).toBe(60);
    expect(k.spi).toBe(0.5);
    // la curva sale ordenada e incluye el punto real de hoy
    expect(k.curvaS.map((p) => p.fecha)).toEqual(["2026-05-01", "2026-06-01", "2026-06-15", "2026-08-01"]);
    expect(k.curvaS.find((p) => p.fecha === "2026-06-15")).toMatchObject({ planeado: 60, real: 30 });
  });

  it("pasada la fecha de término planificada, lo planeado es 100 %", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 90)]);
    cargar.mockResolvedValue(programacion({ curvaS: [{ fecha: "2026-01-01", avancePct: 10 }, { fecha: "2026-03-01", avancePct: 70 }] }));
    const k = await evmService.calcularKpis("p1");
    expect(k.avancePlaneado).toBe(100);
    expect(k.spi).toBe(0.9);
  });

  it("macro partidas: las 6 de mayor peso, con su semáforo contra lo planeado", async () => {
    listPartidas.mockResolvedValue([
      partida("a", 500, 95), partida("b", 300, 40), partida("c", 100, 10),
      partida("d", 50, 0), partida("e", 20, 0), partida("f", 20, 0), partida("g", 10, 0),
    ]);
    cargar.mockResolvedValue(programacion({ curvaS: [{ fecha: "2026-06-01", avancePct: 100 }, { fecha: "2026-12-01", avancePct: 100 }] }));
    const k = await evmService.calcularKpis("p1");
    expect(k.macroPartidas).toHaveLength(6);
    expect(k.macroPartidas.map((m) => m.id)).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(k.macroPartidas[0]).toMatchObject({ peso: 50, estado: "success" }); // 95/100 ≥ 0,9
    expect(k.macroPartidas[1].estado).toBe("error"); // 40/100 < 0,6
  });

  it("sin plan, el semáforo no penaliza", async () => {
    listPartidas.mockResolvedValue([partida("a", 100, 0)]);
    const k = await evmService.calcularKpis("p1");
    expect(k.macroPartidas[0].estado).toBe("success");
  });

  it("próximos hitos: solo tareas sin terminar, más cercanas primero, máximo 4, críticos sin holgura", async () => {
    listPartidas.mockResolvedValue([partida("a", 100, 10)]);
    cargar.mockResolvedValue(programacion({
      tareas: [
        { tareaId: "t1", partidaId: "Excavación", terminoEstimado: "2026-06-20", holgura: 0 },
        { tareaId: "t2", partidaId: "Radier", terminoEstimado: "2026-06-17", holgura: 5, avanceReal: 40 },
        { tareaId: "t3", partidaId: "Listo", terminoEstimado: "2026-06-16", avanceReal: 100 },
        { tareaId: "t4", partidaId: "Sin fecha" },
        { tareaId: "t5", partidaId: "Atrasada", inicioEstimado: "2026-06-10", holgura: -2 },
        { tareaId: "t6", partidaId: "T6", terminoEstimado: "2026-07-01" },
        { tareaId: "t7", partidaId: "T7", terminoEstimado: "2026-07-02" },
      ],
    }));
    const k = await evmService.calcularKpis("p1");
    expect(k.proximosHitos.map((h) => h.id)).toEqual(["t5", "t2", "t1", "t6"]);
    expect(k.proximosHitos[0]).toMatchObject({ diasRestantes: -5, esCritico: true });
    expect(k.proximosHitos[1]).toMatchObject({ diasRestantes: 2, esCritico: false });
  });
  it("programación guardada con holgura 0 en todas: la criticidad se recalcula con las dependencias", async () => {
    listPartidas.mockResolvedValue([partida("a", 100, 10)]);
    const t = (tareaId: string, duracionDias: number, predecesoras: string[], termino: string) => ({
      tareaId, partidaId: tareaId, duracionDias, predecesoras, holgura: 0, avanceReal: 0, terminoEstimado: termino,
    });
    cargar.mockResolvedValue(programacion({
      tareas: [t("A", 5, [], "2026-06-22"), t("B", 3, ["A"], "2026-06-25"), t("C", 1, ["A"], "2026-06-23")],
    }));
    const k = await evmService.calcularKpis("p1");
    const critico = Object.fromEntries(k.proximosHitos.map((h) => [h.id, h.esCritico]));
    expect(critico).toEqual({ A: true, B: true, C: false });
  });
});
