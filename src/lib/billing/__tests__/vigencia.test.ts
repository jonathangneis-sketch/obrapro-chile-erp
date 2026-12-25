import { describe, expect, it } from "vitest";
import {
  DIAS_GRACIA_SUSCRIPCION,
  estaAlDia,
  resolverVigencia,
  tramoDeAviso,
} from "../vigencia";

const AHORA = new Date("2026-12-10T15:00:00.000Z");
const enDias = (n: number, desde = AHORA) => new Date(desde.getTime() + n * 86_400_000).toISOString();

const sub = (over: Record<string, unknown> = {}) => ({
  plan: "pro",
  estado: "active",
  venceEn: enDias(10),
  ...over,
});

describe("resolverVigencia", () => {
  it("la gracia por omisión es de 3 días (decisión pendiente del dueño)", () => {
    expect(DIAS_GRACIA_SUSCRIPCION).toBe(3);
  });

  it("sin suscripción o plan gratuito: gratuito", () => {
    expect(resolverVigencia(null, AHORA).planEfectivo).toBe("free");
    expect(resolverVigencia({ plan: "free", estado: "active" }, AHORA).planEfectivo).toBe("free");
  });

  it("al día: rige el plan pagado y calcula los días que faltan", () => {
    const v = resolverVigencia(sub(), AHORA);
    expect(v).toMatchObject({ planEfectivo: "pro", fase: "vigente", diasParaVencer: 10 });
  });

  it("plan desconocido en el documento: gratuito (nunca se concede por defecto)", () => {
    expect(resolverVigencia(sub({ plan: "platino" }), AHORA).planEfectivo).toBe("free");
  });

  it("vencida hace 1 día: sigue el plan pagado durante la gracia", () => {
    const v = resolverVigencia(sub({ venceEn: enDias(-1) }), AHORA);
    expect(v.planEfectivo).toBe("pro");
    expect(v.fase).toBe("en_gracia");
    expect(v.graciaHasta).toBe(enDias(DIAS_GRACIA_SUSCRIPCION - 1));
  });

  it("también en gracia cuando el estado ya quedó past_due", () => {
    const v = resolverVigencia(sub({ estado: "past_due", venceEn: enDias(-2) }), AHORA);
    expect(v.planEfectivo).toBe("pro");
    expect(v.fase).toBe("en_gracia");
  });

  it("pasada la gracia: gratuito", () => {
    const v = resolverVigencia(sub({ venceEn: enDias(-(DIAS_GRACIA_SUSCRIPCION + 1)) }), AHORA);
    expect(v.planEfectivo).toBe("free");
    expect(v.fase).toBe("vencida");
  });

  it("gracia 0: el corte es al vencer, como antes", () => {
    const v = resolverVigencia(sub({ venceEn: enDias(-0.01) }), AHORA, 0);
    expect(v.planEfectivo).toBe("free");
  });

  it("cancelada al vencer: conserva el plan hasta venceEn y NO tiene gracia", () => {
    expect(resolverVigencia(sub({ cancelaAlVencer: true }), AHORA)).toMatchObject({
      planEfectivo: "pro",
      fase: "cancelada_vigente",
    });
    const vencida = resolverVigencia(sub({ cancelaAlVencer: true, venceEn: enDias(-1) }), AHORA);
    expect(vencida.planEfectivo).toBe("free");
  });

  it("estado cancelled u otro desconocido: gratuito", () => {
    expect(resolverVigencia(sub({ estado: "cancelled" }), AHORA).planEfectivo).toBe("free");
    expect(resolverVigencia(sub({ estado: "otra-cosa" }), AHORA).planEfectivo).toBe("free");
  });

  it("C-1: past_due con fecha futura cuenta como vigente (un pago renovó venceEn; nunca deja gratuito a quien pagó)", () => {
    const v = resolverVigencia(sub({ estado: "past_due" }), AHORA);
    expect(v).toMatchObject({ planEfectivo: "pro", fase: "vigente" });
    expect(tramoDeAviso(sub({ estado: "past_due", venceEn: enDias(30) }), AHORA)).toBeNull(); // no se avisa "corte"
  });

  it("past_due sin fecha válida: no se concede", () => {
    expect(resolverVigencia({ plan: "pro", estado: "past_due" }, AHORA).planEfectivo).toBe("free");
  });
});

describe("estaAlDia", () => {
  it("solo true si está pagada y sin vencer (la gracia no cuenta)", () => {
    expect(estaAlDia(sub(), AHORA)).toBe(true);
    expect(estaAlDia(sub({ cancelaAlVencer: true }), AHORA)).toBe(true);
    expect(estaAlDia(sub({ venceEn: enDias(-1) }), AHORA)).toBe(false);
    expect(estaAlDia(null, AHORA)).toBe(false);
  });
});

describe("tramoDeAviso", () => {
  it.each([
    [10, null],
    [8.5, null],
    [7.5, "7d"],
    [6.9, "7d"],
    [4, "7d"],
    [3.2, "3d"],
    [1.5, "1d"],
    [0.4, "1d"],
  ])("faltan %s días → %s", (dias, esperado) => {
    expect(tramoDeAviso(sub({ venceEn: enDias(dias as number) }), AHORA)).toBe(esperado);
  });

  it("vencida en gracia → vence; pasada la gracia → corte (solo 7 días después)", () => {
    expect(tramoDeAviso(sub({ venceEn: enDias(-1) }), AHORA)).toBe("vence");
    expect(tramoDeAviso(sub({ venceEn: enDias(-(DIAS_GRACIA_SUSCRIPCION + 2)) }), AHORA)).toBe("corte");
    expect(tramoDeAviso(sub({ venceEn: enDias(-(DIAS_GRACIA_SUSCRIPCION + 30)) }), AHORA)).toBeNull();
  });

  it("no avisa a gratuitos ni a quien canceló a propósito", () => {
    expect(tramoDeAviso({ plan: "free", estado: "active", venceEn: enDias(1) }, AHORA)).toBeNull();
    expect(tramoDeAviso(sub({ cancelaAlVencer: true, venceEn: enDias(1) }), AHORA)).toBeNull();
    expect(tramoDeAviso(sub({ estado: "cancelled", venceEn: enDias(1) }), AHORA)).toBeNull();
  });
});
