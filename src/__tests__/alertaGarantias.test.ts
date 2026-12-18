import { describe, it, expect } from "vitest";
import { garantiasDeSeguimiento, resumenAlertaGarantias } from "../lib/domain/legal/alertaGarantias";

const HOY = "2026-12-18";

describe("alerta de garantías — resumen", () => {
  it("clasifica vencidas, críticas (0–7 días) y por vencer (8–30)", () => {
    const r = resumenAlertaGarantias(
      [
        { fechaVencimiento: "2026-12-10" }, // vencida
        { fechaVencimiento: "2026-12-18" }, // hoy → crítica
        { fechaVencimiento: "2026-12-25" }, // 7 días → crítica
        { fechaVencimiento: "2026-12-26" }, // 8 días → por vencer
        { fechaVencimiento: "2027-01-17" }, // 30 días → por vencer
        { fechaVencimiento: "2027-01-18" }, // 31 días → fuera
      ],
      HOY,
    );
    expect(r).toEqual({ vencidas: 1, criticas: 2, porVencer: 2, total: 5 });
  });

  it("ignora devueltas y garantías sin fecha", () => {
    const r = resumenAlertaGarantias(
      [{ estado: "Devuelta", fechaVencimiento: "2026-12-01" }, { estado: "Vigente" }, {}],
      HOY,
    );
    expect(r.total).toBe(0);
  });

  it("sin garantías no hay aviso", () => {
    expect(resumenAlertaGarantias([], HOY)).toEqual({ vencidas: 0, criticas: 0, porVencer: 0, total: 0 });
  });
});

describe("alerta de garantías — garantías de licitación", () => {
  it("solo emitidas y presentadas con fecha válida", () => {
    const r = garantiasDeSeguimiento([
      { estado: "emitida", vencimiento: "2026-12-20" },
      { estado: "presentada", vencimiento: "2026-12-22T00:00:00.000Z" },
      { estado: "pendiente", vencimiento: "2026-12-20" },
      { estado: "liberada", vencimiento: "2026-12-20" },
      { estado: "ejecutada", vencimiento: "2026-12-20" },
      { estado: "emitida" },
      { estado: "emitida", vencimiento: "pronto" },
      null,
      "texto",
    ]);
    expect(r).toEqual([{ fechaVencimiento: "2026-12-20" }, { fechaVencimiento: "2026-12-22" }]);
  });

  it("un valor que no es lista devuelve vacío", () => {
    expect(garantiasDeSeguimiento(undefined)).toEqual([]);
    expect(garantiasDeSeguimiento({})).toEqual([]);
  });
});
