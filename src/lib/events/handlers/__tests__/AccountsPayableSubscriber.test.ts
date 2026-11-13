import { describe, it, expect, vi, beforeEach } from "vitest";

const upsert = vi.fn();
const existeAgregada = vi.fn();
vi.mock("../../../repositories/FinanzasRepository", () => ({
  FinanzasRepository: {
    upsertObligacionNomina: (...a: unknown[]) => upsert(...a),
    existeObligacionPreviredAgregada: (...a: unknown[]) => existeAgregada(...a),
  },
}));

import { onRemuneracionLiquidadaForPayables } from "../AccountsPayableSubscriber";
import type { DomainEvent } from "../../eventBus";

const evento = (payload: Record<string, unknown>, tenantId: string | null = "org1") =>
  ({ payload, context: { tenantId } }) as unknown as DomainEvent;

const base = {
  liquidacionId: "liq-12345-abc", trabajadorNombre: "Ana Pérez", trabajadorRut: "12.345.678-5",
  periodo: "2026-11", liquido: 800_000, previredTrabajador: 176_000, previredEmpleador: 78_000,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  existeAgregada.mockResolvedValue(false);
  upsert.mockResolvedValue(undefined);
});

describe("cuentas por pagar desde la liquidación", () => {
  it("crea la deuda del sueldo líquido (día 5) y la de Previred (día 13) del mes siguiente", async () => {
    await onRemuneracionLiquidadaForPayables(evento(base));
    expect(upsert).toHaveBeenCalledTimes(2);
    const [, claveSueldo, sueldo] = upsert.mock.calls[0];
    expect(claveSueldo).toEqual({ liquidacionId: "liq-12345-abc", concepto: "sueldo_liquido" });
    expect(sueldo).toMatchObject({ monto: 800_000, fechaVencimiento: "2026-12-05", origen: "nomina", periodo: "2026-11" });
    const [, clavePrev, previred] = upsert.mock.calls[1];
    expect(clavePrev.concepto).toBe("previred_liquidacion");
    expect(previred).toMatchObject({ monto: 254_000, fechaVencimiento: "2026-12-13", entidad: "PREVIRED" });
  });

  it("diciembre vence en enero del año siguiente", async () => {
    await onRemuneracionLiquidadaForPayables(evento({ ...base, periodo: "2026-12" }));
    expect(upsert.mock.calls[0][2].fechaVencimiento).toBe("2027-01-05");
  });

  it("no duplica Previred si el archivo del período ya generó la deuda agregada", async () => {
    existeAgregada.mockResolvedValue(true);
    await onRemuneracionLiquidadaForPayables(evento(base));
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("sin cotizaciones no crea deuda de Previred", async () => {
    await onRemuneracionLiquidadaForPayables(evento({ ...base, previredTrabajador: 0, previredEmpleador: 0 }));
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("ignora eventos sin organización o sin líquido", async () => {
    await onRemuneracionLiquidadaForPayables(evento(base, null));
    await onRemuneracionLiquidadaForPayables(evento({ ...base, liquido: undefined }));
    expect(upsert).not.toHaveBeenCalled();
  });

  it("un fallo al guardar no rompe el flujo de la liquidación", async () => {
    upsert.mockRejectedValue(new Error("firestore"));
    await expect(onRemuneracionLiquidadaForPayables(evento(base))).resolves.toBeUndefined();
  });
});
