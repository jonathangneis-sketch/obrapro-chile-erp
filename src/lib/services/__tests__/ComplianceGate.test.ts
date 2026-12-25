import { describe, it, expect, vi, beforeEach } from "vitest";

const validar = vi.fn();
const publishEvent = vi.fn();
const activateWorker = vi.fn();
const saveLiquidacion = vi.fn();
const solicitarCosto = vi.fn();

vi.mock("../RrhhComplianceService", () => ({ RrhhComplianceService: { validar: (...a: unknown[]) => validar(...a) } }));
vi.mock("../../events/eventBus", () => ({ publishEvent: (...a: unknown[]) => publishEvent(...a) }));
vi.mock("../../repositories/HRRepository", () => ({
  HRRepository: class {
    activateWorker = activateWorker;
    saveLiquidacion = saveLiquidacion;
  },
}));
vi.mock("../costoLaboralClient", () => ({
  solicitarCostoLaboralServidor: (...a: unknown[]) => solicitarCosto(...a),
}));

import {
  aporteEmpleadorPrevired,
  validarComplianceTrabajador,
  activarTrabajadorConGate,
  liquidarConGate,
  registrarEventoLiquidacion,
} from "../ComplianceGate";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const todoOk = {
  tieneContrato: true, tieneAfp: true, tieneSalud: true, tieneSeguroCesantia: true,
  tieneMutual: true, tieneOdi: true, tieneEpp: true, rutValido: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  publishEvent.mockResolvedValue(undefined);
});

describe("validarComplianceTrabajador", () => {
  it("aprueba cuando se cumplen los 8 requisitos obligatorios", async () => {
    validar.mockResolvedValue(todoOk);
    const r = await validarComplianceTrabajador("t1", "org1");
    expect(r.ok).toBe(true);
    expect(r.faltantes).toEqual([]);
    expect(r.checks).toHaveLength(8);
  });

  it("lista exactamente lo que falta", async () => {
    validar.mockResolvedValue({ ...todoOk, tieneOdi: false, tieneEpp: false });
    const r = await validarComplianceTrabajador("t1", "org1");
    expect(r.ok).toBe(false);
    expect(r.faltantes).toEqual(["ODI", "EPP"]);
  });

  it("lo que no se pudo verificar cuenta como faltante, salvo el RUT (se asume válido si no se informa)", async () => {
    validar.mockResolvedValue({});
    const r = await validarComplianceTrabajador("t1", "org1");
    expect(r.faltantes).toEqual(["CONTRATO", "AFP", "SALUD", "SEGURO_CESANTIA", "MUTUAL", "ODI", "EPP"]);
  });

  it("un check informado por el servicio pisa al calculado", async () => {
    validar.mockResolvedValue({ ...todoOk, checks: [{ codigo: "AFP", ok: false, obligatorio: true, mensaje: "AFP sin afiliación vigente" }] });
    const r = await validarComplianceTrabajador("t1", "org1");
    expect(r.faltantes).toEqual(["AFP"]);
    expect(r.checks.find((c) => c.codigo === "AFP")?.mensaje).toBe("AFP sin afiliación vigente");
  });
});

describe("activarTrabajadorConGate", () => {
  const params = { trabajadorId: "t1", organizationId: "org1", userId: "u1", contratoId: "c1", user: { uid: "u1" } as never };

  it("no activa y deja evento de incumplimiento si faltan requisitos", async () => {
    validar.mockResolvedValue({ ...todoOk, tieneMutual: false });
    await expect(activarTrabajadorConGate(params)).rejects.toThrow(/MUTUAL/);
    expect(activateWorker).not.toHaveBeenCalled();
    expect(publishEvent).toHaveBeenCalledWith("rrhh.compliance.fallido.v1", expect.objectContaining({ faltantes: ["MUTUAL"] }), expect.anything());
  });

  it("activa y publica los eventos cuando todo está en regla", async () => {
    validar.mockResolvedValue(todoOk);
    const r = await activarTrabajadorConGate({ ...params, obraId: "o1" });
    expect(r.success).toBe(true);
    expect(activateWorker).toHaveBeenCalledWith("t1", "c1", params.user);
    const tipos = publishEvent.mock.calls.map((c) => c[0]);
    expect(tipos).toEqual(["rrhh.compliance.validado.v1", "rrhh.trabajador.activado.v1"]);
  });

  it("si falla la publicación del evento, la activación igual se completa", async () => {
    validar.mockResolvedValue(todoOk);
    publishEvent.mockRejectedValue(new Error("sin red"));
    await expect(activarTrabajadorConGate(params)).resolves.toMatchObject({ success: true });
  });
});

describe("liquidarConGate", () => {
  it("no guarda la liquidación si el trabajador no cumple", async () => {
    validar.mockResolvedValue({ ...todoOk, tieneContrato: false });
    await expect(
      liquidarConGate({ trabajadorId: "t1", organizationId: "org1", userId: "u1", liquidacionData: { periodo: "2026-11" } as never, user: {} as never }),
    ).rejects.toThrow(/CONTRATO/);
    expect(saveLiquidacion).not.toHaveBeenCalled();
  });

  it("guarda y publica la liquidación cuando cumple", async () => {
    validar.mockResolvedValue(todoOk);
    saveLiquidacion.mockResolvedValue({ id: "l1" });
    const r = await liquidarConGate({
      trabajadorId: "t1", organizationId: "org1", userId: "u1",
      liquidacionData: { periodo: "2026-11", proyectoId: "p1", totalHaberes: 1_000_000, alcanceLiquido: 800_000 } as never,
      user: {} as never,
    });
    expect(r).toEqual({ id: "l1" });
    expect(publishEvent).toHaveBeenCalledWith("rrhh.remuneracion.liquidada.v1", expect.objectContaining({ liquidacionId: "l1", liquido: 800_000 }), expect.anything());
  });
});

describe("aporteEmpleadorPrevired", () => {
  const costo = (extra: Record<string, unknown> = {}) =>
    ({ sis: 10_000, mutual: 9_000, afcEmpleador: 24_000, ccaf: 5_000, ...extra }) as LiquidacionSueldo["costoEmpleador"];

  it("suma mutual, AFC del empleador, CCAF y la reforma previsional (el SIS ya va dentro del 3,5 %)", () => {
    expect(aporteEmpleadorPrevired(costo({ reformaPrevisional: { total: 35_000 } }), "2026-11")).toBe(73_000);
  });

  it("antes de ago-2026 el SIS se paga aparte y se suma", () => {
    expect(aporteEmpleadorPrevired(costo({ reformaPrevisional: { total: 10_000 } }), "2026-07")).toBe(58_000);
  });

  it("sin reforma (liquidaciones anteriores) no suma nada de más", () => {
    expect(aporteEmpleadorPrevired(costo())).toBe(48_000);
  });

  it("sin costo empleador es 0", () => {
    expect(aporteEmpleadorPrevired(undefined)).toBe(0);
  });
});

describe("registrarEventoLiquidacion", () => {
  const liq = {
    id: "l1", trabajadorId: "t1", trabajadorNombre: "Ana", trabajadorRut: "1-9", proyectoId: "p1", periodo: "2026-11",
    totalHaberes: 1_000_000, alcanceLiquido: 800_000,
    descuentoAFP: { monto: 100_000 }, descuentoSalud: { monto: 70_000 }, descuentoSeguroCesantia: 6_000,
    costoEmpleador: { sis: 10_000, mutual: 9_000, afcEmpleador: 24_000, ccaf: 0, reformaPrevisional: { total: 35_000 }, costoTotalEmpleador: 1_078_000 },
  } as unknown as LiquidacionSueldo;

  beforeEach(() => {
    validar.mockResolvedValue(todoOk);
    solicitarCosto.mockResolvedValue({ ok: true, costoEmpresa: 1_068_000, destinos: [], asientosEscritos: 1, estimacionAsistenciaRetirada: 0, avisos: [] });
  });

  it("publica la liquidación con lo que se debe a Previred, reforma incluida", async () => {
    const r = await registrarEventoLiquidacion({ liquidacion: liq, organizationId: "org1", userId: "u1" });
    expect(r.eventoPublicado).toBe(true);
    const evento = publishEvent.mock.calls.find((c) => c[0] === "rrhh.remuneracion.liquidada.v1")!;
    expect(evento[1]).toMatchObject({ previredTrabajador: 176_000, previredEmpleador: 68_000, costoEmpresa: 1_068_000 });
    // Ya no se inventa una partida "mo_general": el destino lo decide el servidor.
    expect(evento[1]).not.toHaveProperty("partidaId");
  });

  it("el costo de empresa del evento no cuenta el SIS dos veces en una liquidación guardada de ago-dic 2026", async () => {
    // Snapshot legado: SIS 10.000 + mutual 9.000 + AFC 24.000 + reforma 35.000 = 78.000 de leyes sociales.
    const legado = {
      ...liq,
      costoEmpleador: { ...liq.costoEmpleador, costoTotalEmpleador: 1_078_000 },
    } as unknown as LiquidacionSueldo;
    await registrarEventoLiquidacion({ liquidacion: legado, organizationId: "org1", userId: "u1" });
    const evento = publishEvent.mock.calls.filter((c) => c[0] === "rrhh.remuneracion.liquidada.v1").pop()!;
    expect(evento[1].costoEmpresa).toBe(1_068_000);
  });

  it("si la liquidación ya viene corregida (marca sisIncluidoEnReforma) el costo no se toca", async () => {
    const nuevo = {
      ...liq,
      costoEmpleador: { ...liq.costoEmpleador, sisIncluidoEnReforma: true, costoTotalEmpleador: 1_068_000 },
    } as unknown as LiquidacionSueldo;
    await registrarEventoLiquidacion({ liquidacion: nuevo, organizationId: "org1", userId: "u1" });
    const evento = publishEvent.mock.calls.filter((c) => c[0] === "rrhh.remuneracion.liquidada.v1").pop()!;
    expect(evento[1].costoEmpresa).toBe(1_068_000);
  });

  it("el costo de obra y la cuenta por pagar los pide al servidor (no se escriben desde el navegador)", async () => {
    const r = await registrarEventoLiquidacion({ liquidacion: liq, organizationId: "org1", userId: "u1" });
    expect(solicitarCosto).toHaveBeenCalledWith("l1");
    expect(r.costoLaboral).toMatchObject({ ok: true });
  });

  it("si el servidor no pudo registrar el costo, lo informa en vez de perderlo", async () => {
    solicitarCosto.mockResolvedValue({ ok: false, error: "Sin conexión." });
    const r = await registrarEventoLiquidacion({ liquidacion: liq, organizationId: "org1", userId: "u1" });
    expect(r.costoLaboral).toEqual({ ok: false, error: "Sin conexión." });
    expect(r.eventoPublicado).toBe(true);
  });

  it("el compliance solo informa: si falla, igual publica la liquidación y deja el incumplimiento", async () => {
    validar.mockResolvedValue({ ...todoOk, tieneOdi: false });
    const r = await registrarEventoLiquidacion({ liquidacion: liq, organizationId: "org1", userId: "u1" });
    expect(r.compliance?.faltantes).toEqual(["ODI"]);
    const tipos = publishEvent.mock.calls.map((c) => c[0]);
    expect(tipos).toContain("rrhh.compliance.fallido.v1");
    expect(tipos).toContain("rrhh.remuneracion.liquidada.v1");
    expect(r.eventoPublicado).toBe(true);
  });

  it("si Firestore falla al evaluar el compliance, el evento de la liquidación sale igual", async () => {
    validar.mockRejectedValue(new Error("sin red"));
    const r = await registrarEventoLiquidacion({ liquidacion: liq, organizationId: "org1", userId: "u1" });
    expect(r.compliance).toBeNull();
    expect(r.eventoPublicado).toBe(true);
  });

  it("informa que no se publicó si el bus falla", async () => {
    publishEvent.mockRejectedValue(new Error("bus caído"));
    const r = await registrarEventoLiquidacion({ liquidacion: liq, organizationId: "org1", userId: "u1" });
    expect(r.eventoPublicado).toBe(false);
  });
});
