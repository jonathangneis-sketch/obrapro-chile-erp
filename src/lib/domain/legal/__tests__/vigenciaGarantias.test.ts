import { describe, expect, it } from "vitest";
import {
  DIAS_AVISO_GARANTIA,
  garantiaPorVencer,
  vigenciaGarantia,
} from "../vigenciaGarantias";

const HOY = "2026-11-07";

describe("vigenciaGarantia", () => {
  it("una garantía futura conserva su estado y cuenta los días que faltan", () => {
    expect(vigenciaGarantia({ estado: "Vigente", fechaVencimiento: "2026-12-07" }, HOY)).toEqual({
      estadoEfectivo: "Vigente",
      vencida: false,
      diasRestantes: 30,
    });
  });

  it("si la fecha ya pasó, el estado efectivo es «Vencida» aunque Firestore diga «Vigente»", () => {
    const v = vigenciaGarantia({ estado: "Vigente", fechaVencimiento: "2026-11-01" }, HOY);
    expect(v).toEqual({ estadoEfectivo: "Vencida", vencida: true, diasRestantes: -6 });
  });

  it("el día del vencimiento todavía no está vencida (0 días restantes)", () => {
    const v = vigenciaGarantia({ estado: "Vigente", fechaVencimiento: HOY }, HOY);
    expect(v).toMatchObject({ vencida: false, diasRestantes: 0 });
  });

  it("una garantía devuelta no se recalcula: conserva su estado y no tiene días", () => {
    const v = vigenciaGarantia({ estado: "Devuelta", fechaVencimiento: "2020-01-01" }, HOY);
    expect(v).toEqual({ estadoEfectivo: "Devuelta", vencida: false, diasRestantes: null });
  });

  it("sin fecha de vencimiento no inventa una: devuelve «Vigente» y días en null", () => {
    expect(vigenciaGarantia({}, HOY)).toEqual({
      estadoEfectivo: "Vigente",
      vencida: false,
      diasRestantes: null,
    });
  });

  it("no depende de la zona horaria del proceso: la fecha «hoy» es un parámetro", () => {
    const g = { estado: "Vigente", fechaVencimiento: "2026-11-07" };
    expect(vigenciaGarantia(g, "2026-11-06").diasRestantes).toBe(1);
    expect(vigenciaGarantia(g, "2026-11-08").diasRestantes).toBe(-1);
  });
});

describe("garantiaPorVencer", () => {
  it("entra en el aviso justo en el límite de 30 días, no a los 31", () => {
    expect(garantiaPorVencer({ fechaVencimiento: "2026-12-07" }, HOY)).toBe(true);
    expect(garantiaPorVencer({ fechaVencimiento: "2026-12-08" }, HOY)).toBe(false);
    expect(DIAS_AVISO_GARANTIA).toBe(30);
  });

  it("una garantía ya vencida sigue contando como aviso (es más urgente, no menos)", () => {
    expect(garantiaPorVencer({ fechaVencimiento: "2026-01-01" }, HOY)).toBe(true);
  });

  it("devuelta o sin fecha nunca avisa", () => {
    expect(garantiaPorVencer({ estado: "Devuelta", fechaVencimiento: "2026-01-01" }, HOY)).toBe(false);
    expect(garantiaPorVencer({ estado: "Vigente" }, HOY)).toBe(false);
  });
});
