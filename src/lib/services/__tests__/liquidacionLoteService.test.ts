import { beforeEach, describe, expect, it, vi } from "vitest";

const { listarPeriodo, emitirYNotificar } = vi.hoisted(() => ({
  listarPeriodo: vi.fn(),
  emitirYNotificar: vi.fn(),
}));

vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { listLiquidacionesPorPeriodo: listarPeriodo },
}));
vi.mock("@/lib/services/liquidacionEmisionService", () => ({
  liquidacionEmisionService: { emitirYNotificar },
}));

import {
  clasificarParaLote,
  liquidacionLoteService,
  ordenarDesde,
} from "../liquidacionLoteService";

const liq = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, trabajadorNombre: `T ${id}`, periodo: "2026-10", ...extra }) as never;

const base = {
  organizationId: "o1",
  periodo: "2026-10",
  actorUid: "u1",
  appOrigin: "https://x.cl",
  pausaMs: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  emitirYNotificar.mockResolvedValue({
    ok: true,
    correo: { intentado: true, enviado: true, destinatario: "a@b.cl" },
  });
});

describe("clasificarParaLote", () => {
  it("omite firmadas y ya avisadas, salvo reintentar", () => {
    expect(clasificarParaLote(liq("a", { firmadaEn: "x" }), true)).toBe("omitida_firmada");
    expect(clasificarParaLote(liq("a", { notificadaEn: "x" }), false)).toBe("omitida_ya_enviada");
    expect(clasificarParaLote(liq("a", { notificadaEn: "x" }), true)).toBe("procesar");
    expect(clasificarParaLote(liq("a"), false)).toBe("procesar");
  });
});

describe("ordenarDesde", () => {
  it("ordena por id y corta tras el cursor", () => {
    const r = ordenarDesde([liq("c"), liq("a"), liq("b")], "a");
    expect(r.map((l) => l.id)).toEqual(["b", "c"]);
  });
});

describe("liquidacionLoteService.emitirLote", () => {
  it("emite y avisa a cada trabajador, uno por uno", async () => {
    listarPeriodo.mockResolvedValue([liq("a"), liq("b")]);
    const r = await liquidacionLoteService.emitirLote(base);
    expect(emitirYNotificar).toHaveBeenCalledTimes(2);
    expect(r.resultados.map((x) => x.estado)).toEqual(["enviada", "enviada"]);
    expect(r.siguiente).toBeNull();
  });

  it("es idempotente: no vuelve a enviar lo ya avisado ni lo firmado", async () => {
    listarPeriodo.mockResolvedValue([
      liq("a", { notificadaEn: "x" }),
      liq("b", { firmadaEn: "x" }),
      liq("c"),
    ]);
    const r = await liquidacionLoteService.emitirLote(base);
    expect(emitirYNotificar).toHaveBeenCalledTimes(1);
    expect(r.resultados.map((x) => x.estado)).toEqual([
      "omitida_ya_enviada",
      "omitida_firmada",
      "enviada",
    ]);
  });

  it("clasifica sin correo y error de envío sin detener al resto", async () => {
    listarPeriodo.mockResolvedValue([liq("a"), liq("b"), liq("c")]);
    emitirYNotificar
      .mockResolvedValueOnce({
        ok: true,
        correo: { intentado: true, enviado: false, error: "sin correo real" },
      })
      .mockResolvedValueOnce({
        ok: true,
        correo: { intentado: true, enviado: false, destinatario: "x@y.cl", error: "rechazado" },
      })
      .mockRejectedValueOnce(new Error("boom"));
    const r = await liquidacionLoteService.emitirLote(base);
    expect(r.resultados.map((x) => x.estado)).toEqual(["sin_correo", "error", "error"]);
  });

  it("corta en el máximo por llamada y devuelve cursor para continuar", async () => {
    listarPeriodo.mockResolvedValue([liq("a"), liq("b"), liq("c")]);
    const r1 = await liquidacionLoteService.emitirLote({ ...base, maxPorLlamada: 2 });
    expect(emitirYNotificar).toHaveBeenCalledTimes(2);
    expect(r1.siguiente).toBe("b");

    emitirYNotificar.mockClear();
    const r2 = await liquidacionLoteService.emitirLote({ ...base, maxPorLlamada: 2, desde: r1.siguiente! });
    expect(emitirYNotificar).toHaveBeenCalledTimes(1);
    expect(r2.resultados[0].liquidacionId).toBe("c");
    expect(r2.siguiente).toBeNull();
  });
});
