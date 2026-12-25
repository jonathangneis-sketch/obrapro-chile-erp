import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  listTrabajadores: vi.fn(),
  getAsistencia: vi.fn(),
  listLiquidaciones: vi.fn(),
  registrarMasivo: vi.fn(),
  getResumenesPorFecha: vi.fn(),
  getResumenesPeriodo: vi.fn(),
}));

vi.mock("@/lib/repositories/RRHHRepo", () => ({
  RRHHRepository: class {
    listTrabajadores = m.listTrabajadores;
  },
}));
vi.mock("@/lib/repositories/HRRepository", () => ({
  HRRepository: class {
    getAsistencia = m.getAsistencia;
    listLiquidaciones = m.listLiquidaciones;
    registrarAsistenciaDiaMasivo = m.registrarMasivo;
  },
}));
vi.mock("@/lib/repositories/AsistenciaRepository", () => ({
  AsistenciaRepository: class {
    getResumenesPorFecha = m.getResumenesPorFecha;
    getResumenesPorTrabajadorEnPeriodo = m.getResumenesPeriodo;
  },
}));

import { RRHHApplicationService, aJornadaMarcada } from "../rrhhApplicationService";

const svc = () => new RRHHApplicationService();
const trab = (id: string, nombres: string, apellidos: string, estado = "activo") => ({ id, nombres, apellidos, estado });
const resumen = (trabajadorId: string, over: Record<string, unknown> = {}) => ({
  trabajadorId,
  trabajadorNombre: undefined,
  fecha: "2026-11-02",
  horasOrdinarias: 8,
  horasExtra: 0,
  minutosAtraso: 0,
  estadoJornada: "completa",
  anomalias: [],
  ...over,
});
const manual = (over: Record<string, unknown> = {}) => ({
  estado: "presente",
  horasOrdinarias: 8,
  horasExtras: 0,
  atrasoMinutos: 0,
  partidaId: "pt1",
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.listTrabajadores.mockResolvedValue([]);
  m.getAsistencia.mockResolvedValue(null);
  m.getResumenesPorFecha.mockResolvedValue([]);
  m.getResumenesPeriodo.mockResolvedValue([]);
});

describe("aJornadaMarcada", () => {
  it("traduce horasExtra/minutosAtraso del marcaje (los nombres están invertidos respecto al registro manual)", () => {
    const j = aJornadaMarcada(resumen("t1", { horasExtra: 2, minutosAtraso: 15, anomalias: ["fuera_geocerca"] }) as never);
    expect(j).toEqual({
      horasOrdinarias: 8,
      horasExtra: 2,
      minutosAtraso: 15,
      estadoJornada: "completa",
      anomalias: ["fuera_geocerca"],
    });
  });
});

describe("getNominaConAsistencia", () => {
  it("excluye a los finiquitados y trae la asistencia de cada activo en la fecha", async () => {
    m.listTrabajadores.mockResolvedValue([trab("a", "Ana", "P"), trab("b", "Beto", "Q", "finiquitado"), trab("c", "Carla", "R", "suspendido")]);
    m.getAsistencia.mockImplementation(async (id: string) => (id === "a" ? manual() : null));
    const r = await svc().getNominaConAsistencia("org1", "p1", "2026-11-02");
    expect(r.activos.map((t) => t.id)).toEqual(["a", "c"]);
    expect(r.existentes).toEqual([manual(), null]);
    expect(m.getAsistencia).toHaveBeenCalledWith("a", "2026-11-02", "org1");
    expect(m.getAsistencia).not.toHaveBeenCalledWith("b", expect.anything(), expect.anything());
  });
});

describe("liquidaciones", () => {
  it("filtra por trabajador sin tocar las de otros", async () => {
    m.listLiquidaciones.mockResolvedValue([
      { id: "1", trabajadorId: "a" },
      { id: "2", trabajadorId: "b" },
      { id: "3", trabajadorId: "a" },
    ]);
    const r = await svc().listLiquidacionesPorTrabajador("a", "org1");
    expect(r.map((l) => l.id)).toEqual(["1", "3"]);
    expect(m.listLiquidaciones).toHaveBeenCalledWith("org1");
    expect((await svc().listLiquidaciones("org1"))).toHaveLength(3);
  });
});

describe("guardarAsistenciaDelDia", () => {
  const user = { uid: "u1" } as never;

  it("un 'presente' sin partida (centro de costo) no se guarda", async () => {
    await expect(
      svc().guardarAsistenciaDelDia("p1", [{ estado: "presente", partidaId: "x" }, { estado: "presente" }], user),
    ).rejects.toThrow(/Centro de Costo/);
    expect(m.registrarMasivo).not.toHaveBeenCalled();
  });

  it("ausentes y justificados no necesitan partida; delega en el repositorio canónico", async () => {
    m.registrarMasivo.mockResolvedValue([{ ok: true }]);
    const regs = [{ estado: "ausente" }, { estado: "presente", partidaId: "p" }];
    expect(await svc().guardarAsistenciaDelDia("p1", regs, user)).toEqual([{ ok: true }]);
    expect(m.registrarMasivo).toHaveBeenCalledWith("p1", regs, user);
  });
});

describe("conciliarJornadaDelDia", () => {
  it("día sin marcajes ni registros: sin filas y huboMarcajes=false (no es lo mismo que 'todo cuadra')", async () => {
    m.listTrabajadores.mockResolvedValue([trab("a", "Ana", "P")]);
    const r = await svc().conciliarJornadaDelDia("org1", "p1", "2026-11-02");
    expect(r.jornadas).toEqual([]);
    expect(r.huboMarcajes).toBe(false);
    expect(r).toMatchObject({ proyectoId: "p1", fecha: "2026-11-02" });
  });

  it("marcaje sin registro del capataz: queda a revisión (horas sin partida a la que imputar)", async () => {
    m.getResumenesPorFecha.mockResolvedValue([resumen("a", { trabajadorNombre: "Ana Pérez" })]);
    const r = await svc().conciliarJornadaDelDia("org1", "p1", "2026-11-02");
    expect(r.huboMarcajes).toBe(true);
    expect(r.jornadas).toHaveLength(1);
    expect(r.jornadas[0]).toMatchObject({ trabajadorId: "a", trabajadorNombre: "Ana Pérez", manual: null });
    expect(r.jornadas[0].conciliacion.requiereRevision).toBe(true);
    expect(r.jornadas[0].conciliacion.discrepancias[0].tipo).toBe("sin_registro_manual");
  });

  it("registro 'presente' sin marcaje: día pagado sin respaldo, a revisión, con el nombre desde la nómina", async () => {
    m.listTrabajadores.mockResolvedValue([trab("a", "Ana", "Pérez")]);
    m.getAsistencia.mockResolvedValue(manual());
    const r = await svc().conciliarJornadaDelDia("org1", "p1", "2026-11-02");
    expect(r.jornadas[0]).toMatchObject({ trabajadorNombre: "Ana Pérez", marcaje: null });
    expect(r.jornadas[0].conciliacion.discrepancias[0].tipo).toBe("sin_marcaje");
  });

  it("trabajador de otra faena que marcó en esta obra entra por el marcaje; sin nombre usa el id", async () => {
    m.getResumenesPorFecha.mockResolvedValue([resumen("z9")]);
    m.getAsistencia.mockResolvedValue(manual());
    const r = await svc().conciliarJornadaDelDia("org1", "p1", "2026-11-02");
    expect(r.jornadas[0].trabajadorNombre).toBe("z9");
  });

  it("un trabajador de la nómina sin marcaje ni registro no genera fila", async () => {
    m.listTrabajadores.mockResolvedValue([trab("a", "Ana", "P"), trab("b", "Beto", "Q")]);
    m.getResumenesPorFecha.mockResolvedValue([resumen("a")]);
    m.getAsistencia.mockImplementation(async (id: string) => (id === "a" ? manual() : null));
    const r = await svc().conciliarJornadaDelDia("org1", "p1", "2026-11-02");
    expect(r.jornadas.map((j) => j.trabajadorId)).toEqual(["a"]);
  });

  it("las filas que exigen decisión van primero y dentro de cada bloque en orden alfabético", async () => {
    m.listTrabajadores.mockResolvedValue([
      trab("a", "Zoe", "Z"), // cuadra
      trab("b", "Ana", "A"), // cuadra
      trab("c", "Mario", "M"), // marcaje sin registro → revisar
      trab("d", "Carla", "C"), // presente sin marcaje → revisar
    ]);
    m.getResumenesPorFecha.mockResolvedValue([resumen("a"), resumen("b"), resumen("c")]);
    m.getAsistencia.mockImplementation(async (id: string) => (id === "a" || id === "b" || id === "d" ? manual() : null));
    const r = await svc().conciliarJornadaDelDia("org1", "p1", "2026-11-02");
    const orden = r.jornadas.map((j) => [j.trabajadorId, j.conciliacion.requiereRevision]);
    expect(orden).toEqual([["d", true], ["c", true], ["b", false], ["a", false]]);
    expect(r.resumen).toBeDefined();
  });

  it("no escribe nada: solo informa", async () => {
    m.getResumenesPorFecha.mockResolvedValue([resumen("a")]);
    await svc().conciliarJornadaDelDia("org1", "p1", "2026-11-02");
    expect(m.registrarMasivo).not.toHaveBeenCalled();
  });
});

describe("resumenAsistenciaParaLiquidacion", () => {
  it("pide el mes completo (febrero bisiesto/no bisiesto y meses de 30/31 días)", async () => {
    const s = svc();
    await s.resumenAsistenciaParaLiquidacion("org1", "t1", "2028-02");
    await s.resumenAsistenciaParaLiquidacion("org1", "t1", "2026-02");
    await s.resumenAsistenciaParaLiquidacion("org1", "t1", "2026-11");
    await s.resumenAsistenciaParaLiquidacion("org1", "t1", "2026-12");
    const rangos = m.getResumenesPeriodo.mock.calls.map((c) => [c[2], c[3]]);
    expect(rangos).toEqual([
      ["2028-02-01", "2028-02-29"],
      ["2026-02-01", "2026-02-28"],
      ["2026-11-01", "2026-11-30"],
      ["2026-12-01", "2026-12-31"],
    ]);
  });

  it("suma horas y cuenta días por estado; una anomalía de geocerca queda marcada como bloqueante", async () => {
    m.getResumenesPeriodo.mockResolvedValue([
      resumen("t1", { fecha: "2026-11-02", horasOrdinarias: 8, horasExtra: 2, estadoJornada: "completa", estadoHorasExtra: "aprobado", horasExtraAprobadas: 2 }),
      resumen("t1", { fecha: "2026-11-03", horasOrdinarias: 4, horasExtra: 0, estadoJornada: "parcial", anomalias: ["fuera_geocerca"] }),
      resumen("t1", { fecha: "2026-11-04", horasOrdinarias: 0, horasExtra: 0, estadoJornada: "ausente" }),
    ]);
    const r = await svc().resumenAsistenciaParaLiquidacion("org1", "t1", "2026-11");
    expect(r.periodo).toBe("2026-11");
    expect(r).toMatchObject({
      diasCompletos: 1,
      diasParciales: 1,
      diasAusentes: 1,
      horasOrdinariasTotales: 12,
      horasExtrasTotales: 2,
      diasConAnomalias: 1,
      fechasConAnomaliaBloqueante: ["2026-11-03"],
    });
  });

  it("solo las horas extra aprobadas por RR.HH. se sugieren; las pendientes se informan aparte", async () => {
    m.getResumenesPeriodo.mockResolvedValue([
      resumen("t1", { fecha: "2026-11-02", horasExtra: 3, estadoHorasExtra: "aprobado", horasExtraAprobadas: 3 }),
      resumen("t1", { fecha: "2026-11-03", horasExtra: 5, estadoHorasExtra: "rechazado", horasExtraAprobadas: 0 }),
      resumen("t1", { fecha: "2026-11-04", horasExtra: 2 }),
    ]);
    const r = await svc().resumenAsistenciaParaLiquidacion("org1", "t1", "2026-11");
    expect(r.horasExtrasTotales).toBe(3);
    expect(r.horasExtrasPendientes).toBe(2);
  });

  it("sin marcajes en el mes devuelve ceros", async () => {
    const r = await svc().resumenAsistenciaParaLiquidacion("org1", "t1", "2026-11");
    expect(r).toMatchObject({ horasOrdinariasTotales: 0, horasExtrasTotales: 0, diasCompletos: 0 });
  });
});
