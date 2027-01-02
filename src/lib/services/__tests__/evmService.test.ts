import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const listPartidas = vi.fn();
const cargar = vi.fn();
vi.mock("../presupuestoMaestroService", () => ({ presupuestoMaestroService: { listPartidas: (...a: unknown[]) => listPartidas(...a) } }));
vi.mock("../estadoHerramientaService", () => ({ estadoHerramientaService: { cargar: (...a: unknown[]) => cargar(...a) } }));

const listarAsientos = vi.fn();
vi.mock("@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository", () => ({
  FirestoreCostLedgerRepository: class { list = (...a: unknown[]) => listarAsientos(...a); },
}));

const listarGastos = vi.fn();
vi.mock("@/lib/repositories/FinanzasRepository", () => ({
  FinanzasRepository: class { listGastos = (...a: unknown[]) => listarGastos(...a); },
}));

const listarOcs = vi.fn();
vi.mock("@/lib/repositories/abastecimientoRepository", () => ({ getOrdenesCompra: (...a: unknown[]) => listarOcs(...a) }));

import { Timestamp } from "firebase/firestore";
import { evmService } from "../evmService";

const partida = (id: string, subtotal: number, avancePct: number, costoIncurridoTotal = 0) =>
  ({ id, descripcion: `Partida ${id}`, subtotal, avancePct, costoIncurridoTotal });

const programacion = (data: unknown) => ({ estado: { data } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  cargar.mockResolvedValue({ estado: null });
  listarAsientos.mockResolvedValue([]);
  listarGastos.mockResolvedValue([]);
  listarOcs.mockResolvedValue([]);
});
afterEach(() => vi.useRealTimers());

describe("evmService.calcularKpis", () => {
  it("sin presupuesto lo dice explícitamente y no inventa números", async () => {
    listPartidas.mockResolvedValue([]);
    const k = await evmService.calcularKpis("p1", "org1");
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
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.presupuestoTotal).toBe(1000);
    expect(k.valorGanado).toBe(400); // 600*0,5 + 400*0,25
    expect(k.avanceReal).toBe(40);
  });

  it("avance acotado a 0-100 % y solo subtotales positivos (mismo criterio que avancePonderado)", async () => {
    // Antes: 150 % de avance y un subtotal negativo inflaban el valor ganado
    // (EV = 600*1,5 + 400*0 − 200*0,5 = 800 → avance 100 % sobre BAC 800).
    listPartidas.mockResolvedValue([partida("a", 600, 150), partida("b", 400, -20), partida("c", -200, 50)]);
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.presupuestoTotal).toBe(1000);
    expect(k.valorGanado).toBe(600); // 600*1 + 400*0; la partida negativa no pondera
    expect(k.avanceReal).toBe(60);
    expect(k.macroPartidas.find((m) => m.id === "a")?.avance).toBe(100);
  });

  it("CPI, EAC y desviación al término", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 50, 625)]); // EV 500, AC 625 → CPI 0,8
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.cpi).toBe(0.8);
    expect(k.eac).toBe(1250); // 1000 / 0,8
    expect(k.desviacionCostoTermino).toBe(-250);
    expect(k.margenProyectadoPct).toBe(-25); // (1 - 1/0,8) * 100
  });

  it("un subcontrato facturado baja el CPI; la factura de una OC no se cuenta dos veces", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 50, 250)]);
    listarGastos.mockResolvedValue([
      { categoria: "subcontratos", montoNeto: 250 },
      { categoria: "materiales", montoNeto: 250, ocId: "oc1" },
      { categoria: "gastos_generales", montoNeto: 999 },
    ]);
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.costoReal).toBe(500); // antes 250 → CPI 2, «bajo presupuesto»
    expect(k.cpi).toBe(1);

    listarGastos.mockRejectedValue(new Error("sin red"));
    expect((await evmService.calcularKpis("p1", "org1")).cpi).toBeNull(); // costo incompleto: no se muestra
  });

  it("sin costo incurrido no hay CPI ni proyección (no se divide por cero)", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 50, 0)]);
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.cpi).toBeNull();
    expect(k.eac).toBeNull();
    expect(k.desviacionCostoTermino).toBeNull();
  });

  /** Tarea con fechas guardadas (sin predecesoras: no se recalcula). */
  const tarea = (partidaId: string, inicioEstimado: string, terminoEstimado: string, duracionDias: number) => ({
    tareaId: `t-${partidaId}`, partidaId, inicioEstimado, terminoEstimado, duracionDias,
  });

  it("obra real del recorrido: SPI 0,85 (antes 1,25, «al día») y CPI con la mano de obra sin partida", async () => {
    vi.setSystemTime(new Date("2026-12-30T12:00:00Z"));
    listPartidas.mockResolvedValue([
      partida("radier", 2_650_000, 100, 1_000_000), partida("muro", 1_000_000, 20), partida("pilares", 590_000, 0),
    ]);
    cargar.mockResolvedValue(programacion({
      tareas: [
        tarea("radier", "2026-12-14", "2026-12-18", 5), // terminado
        tarea("muro", "2026-12-21", "2027-01-05", 10), // 7 de 10 días hábiles (25-12 y 01-01 feriados)
        tarea("pilares", "2027-01-06", "2027-01-12", 5),
      ],
    }));
    listarAsientos.mockResolvedValue([
      { tipo: "INCURRIDO", categoria: "MATERIALES", partidaId: "radier", montoNeto: 1_000_000 },
      { tipo: "INCURRIDO", categoria: "MANO_OBRA", montoNeto: 1_323_106 },
      { tipo: "COMPROMETIDO", categoria: "MATERIALES", montoNeto: 500_000 },
      { tipo: "INCURRIDO", categoria: "INDIRECTO", montoNeto: 900_000 },
    ]);
    const k = await evmService.calcularKpis("p1", "org1");
    // Planificado: (2.650.000 + 7/10 × 1.000.000) ÷ 4.240.000 = 79,01 %. Real: 2.850.000 ÷ 4.240.000 = 67,22 %.
    expect(k.avancePlaneado).toBe(79.01);
    expect(k.avanceReal).toBe(67.22);
    expect(k.spi).toBe(0.85);
    expect(k.montoSinProgramar).toBe(0);
    // Costo directo: 1.000.000 en partidas + 1.323.106 sin partida. 2.850.000 ÷ 2.323.106 = 1,23 (antes 2,85).
    expect(k.costoSinPartida).toBe(1_323_106);
    expect(k.costoReal).toBe(2_323_106);
    expect(k.cpi).toBe(1.23);
    expect(k.margenProyectadoPct).toBe(18.7);
    expect(k.curvaS.find((p) => p.fecha === "2026-12-30")).toEqual({ fecha: "2026-12-30", planeado: 79.01, real: 67.22 });
  });

  it("partida fuera del Gantt: SPI solo con las programadas y el monto que quedó fuera", async () => {
    vi.setSystemTime(new Date("2026-06-12T12:00:00Z"));
    listPartidas.mockResolvedValue([partida("a", 600, 50), partida("b", 400, 100)]);
    cargar.mockResolvedValue(programacion({ tareas: [tarea("a", "2026-06-08", "2026-06-12", 5)] }));
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.avanceReal).toBe(70); // 300 + 400 de 1.000
    expect(k.avanceRealProgramado).toBe(50); // solo «a»
    expect(k.avancePlaneado).toBe(100);
    expect(k.spi).toBe(0.5);
    expect(k.montoSinProgramar).toBe(400);
  });

  it("Gantt sin enlazar a partidas (o solo una curva guardada): no hay SPI", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 30)]);
    for (const data of [
      { tareas: [tarea("otra", "2026-06-01", "2026-06-05", 5)] },
      { curvaS: [{ fecha: "2026-05-01", avancePct: 20 }, { fecha: "2026-08-01", avancePct: 80 }] },
    ]) {
      cargar.mockResolvedValue(programacion(data));
      const k = await evmService.calcularKpis("p1", "org1");
      expect(k).toMatchObject({ sinProgramacion: false, programaSinEnlazar: true, spi: null });
    }
  });

  it("sin permiso para leer el libro de costos no hay CPI ni margen: el costo estaría incompleto", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 50, 100)]);
    listarAsientos.mockRejectedValue(new Error("permission-denied"));
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k).toMatchObject({ costoSinPartida: null, cpi: null, eac: null, margenProyectadoPct: null });
    expect((await evmService.calcularKpis("p1", undefined)).cpi).toBeNull();
  });

  it("pasada la fecha de término planificada, lo planeado es 100 %", async () => {
    listPartidas.mockResolvedValue([partida("a", 1000, 90)]);
    cargar.mockResolvedValue(programacion({ tareas: [tarea("a", "2026-01-05", "2026-03-02", 40)] }));
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.avancePlaneado).toBe(100);
    expect(k.spi).toBe(0.9);
  });

  it("macro partidas: las 6 de mayor peso, con su semáforo contra lo planeado", async () => {
    listPartidas.mockResolvedValue([
      partida("a", 500, 95), partida("b", 300, 40), partida("c", 100, 10),
      partida("d", 50, 0), partida("e", 20, 0), partida("f", 20, 0), partida("g", 10, 0),
    ]);
    cargar.mockResolvedValue(programacion({ tareas: [tarea("a", "2026-05-25", "2026-06-05", 9)] }));
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.macroPartidas).toHaveLength(6);
    expect(k.macroPartidas.map((m) => m.id)).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(k.macroPartidas[0]).toMatchObject({ peso: 50, estado: "success" }); // 95/100 ≥ 0,9
    expect(k.macroPartidas[1].estado).toBe("error"); // 40/100 < 0,6
  });

  it("sin plan, el semáforo no penaliza", async () => {
    listPartidas.mockResolvedValue([partida("a", 100, 0)]);
    const k = await evmService.calcularKpis("p1", "org1");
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
    const k = await evmService.calcularKpis("p1", "org1");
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
    const k = await evmService.calcularKpis("p1", "org1");
    const critico = Object.fromEntries(k.proximosHitos.map((h) => [h.id, h.esCritico]));
    expect(critico).toEqual({ A: true, B: true, C: false });
  });

  it("lee las fechas como llegan de Firestore (Timestamp): antes la pantalla Ejecución fallaba completa", async () => {
    const ts = (iso: string) => Timestamp.fromDate(new Date(`${iso}T12:00:00Z`));
    listPartidas.mockResolvedValue([partida("a", 500, 50), partida("b", 500, 0)]);
    const tarea = (tareaId: string, duracionDias: number, predecesoras: string[], inicio: string, termino: string) => ({
      tareaId, partidaId: tareaId, duracionDias, predecesoras, holgura: 0, avanceReal: 0,
      inicioEstimado: ts(inicio), terminoEstimado: ts(termino), inicioManual: predecesoras.length === 0,
    });
    // Lunes 8 a viernes 12 y lunes 15 a viernes 19 de junio. La curva guardada (días corridos) está vieja.
    cargar.mockResolvedValue(programacion({
      tareas: [tarea("a", 5, [], "2026-06-08", "2026-06-12"), tarea("b", 5, ["a"], "2026-06-15", "2026-06-19")],
      curvaS: [{ fecha: ts("2026-06-08"), avancePct: 0 }, { fecha: ts("2026-06-18"), avancePct: 100 }],
    }));
    const k = await evmService.calcularKpis("p1", "org1");
    expect(k.curvaS.map((p) => [p.fecha, p.planeado])).toEqual([
      ["2026-06-07", 0], ["2026-06-14", 50], ["2026-06-15", 60], ["2026-06-19", 100],
    ]);
    expect(k.proximosHitos[0]).toMatchObject({ nombre: "Partida a", fechaISO: "2026-06-12", diasRestantes: -3 });
  });
});
