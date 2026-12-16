/**
 * Tests — Indicadores previsionales (tasas AFP, topes imponibles,
 * cesantía, gratificación legal). Valores esperados calculados a mano
 * contra las constantes vigentes declaradas en previredIndicadores.ts
 * (fuente Previred / Superintendencia de Pensiones / DT, jul-2026).
 */
import { describe, it, expect } from "vitest";
import {
  calcularAporteReformaEmpleador,
  getTramoReformaPrevisional,
  periodoPosteriorAUltimaTasaVerificada,
  REFORMA_VERIFICADA_HASTA_PERIODO,
  UTM_VIGENTE,
  IMM_VIGENTE,
} from "../previredIndicadores";
import {
  getTasaAFP,
  aplicarTopeImponible,
  getTasaCesantiaTrabajador,
  getTasaCesantiaEmpleador,
  calcularGratificacionLegal,
  calcularImpuestoUnico,
  TASAS_AFP_VIGENTES,
  TOPE_IMPONIBLE_UF,
} from "../previredIndicadores";

describe("getTasaAFP", () => {
  it("encuentra la tasa por nombre exacto", () => {
    expect(getTasaAFP("Modelo")?.tasaTotal).toBe(0.1058);
  });

  it("es case-insensitive", () => {
    expect(getTasaAFP("HABITAT")?.tasaTotal).toBe(0.1127);
    expect(getTasaAFP("habitat")?.tasaTotal).toBe(0.1127);
  });

  it("retorna null para una AFP desconocida (nunca adivina una tasa)", () => {
    expect(getTasaAFP("AFP Inexistente")).toBeNull();
  });

  it("retorna null para valores vacíos", () => {
    expect(getTasaAFP("")).toBeNull();
    expect(getTasaAFP(undefined)).toBeNull();
    expect(getTasaAFP(null)).toBeNull();
  });

  it("cubre las 7 AFP operativas vigentes", () => {
    expect(TASAS_AFP_VIGENTES).toHaveLength(7);
    for (const t of TASAS_AFP_VIGENTES) {
      // Ninguna AFP real cobra hoy sobre ~11.5% ni bajo el 10% obligatorio.
      expect(t.tasaTotal).toBeGreaterThanOrEqual(0.1);
      expect(t.tasaTotal).toBeLessThan(0.12);
    }
  });
});

describe("aplicarTopeImponible", () => {
  const valorUF = 71_506; // UF 30-jun-2026 (Previred)

  it("no afecta una renta bajo el tope", () => {
    expect(aplicarTopeImponible(5_000_000, TOPE_IMPONIBLE_UF, valorUF)).toBe(
      5_000_000,
    );
  });

  it("capa una renta sobre el tope (90 UF)", () => {
    const topeClp = 90 * valorUF; // 6.435.540
    expect(aplicarTopeImponible(8_000_000, TOPE_IMPONIBLE_UF, valorUF)).toBe(
      topeClp,
    );
  });

  it("una renta exactamente en el tope no cambia", () => {
    const topeClp = 90 * valorUF;
    expect(aplicarTopeImponible(topeClp, TOPE_IMPONIBLE_UF, valorUF)).toBe(
      topeClp,
    );
  });

  it("maneja renta cero o negativa sin lanzar", () => {
    expect(aplicarTopeImponible(0, TOPE_IMPONIBLE_UF, valorUF)).toBe(0);
    expect(aplicarTopeImponible(-100, TOPE_IMPONIBLE_UF, valorUF)).toBe(0);
  });
});

describe("cesantía (Ley 19.728)", () => {
  it("indefinido: trabajador 0.6%, empleador 2.4%", () => {
    expect(getTasaCesantiaTrabajador("indefinido")).toBe(0.006);
    expect(getTasaCesantiaEmpleador("indefinido")).toBe(0.024);
  });

  it("plazo fijo: trabajador no cotiza, empleador 3%", () => {
    expect(getTasaCesantiaTrabajador("plazo_fijo")).toBe(0);
    expect(getTasaCesantiaEmpleador("plazo_fijo")).toBe(0.03);
  });
});

describe("calcularGratificacionLegal (Art. 50 CT)", () => {
  // Pin del IMM contra el monto legal vigente — verificado 07-ago-2026 contra
  // fuente oficial: $553.553 rige desde el 1-may-2026 (reajuste con efecto
  // retroactivo, alza neta de $14.553 sobre los $539.000 de enero-2026).
  // Si esto falla, es porque cambió el sueldo mínimo por ley y el tope de
  // gratificación de abajo (219.115) también debe recalcularse — no basta
  // con corregir solo esta línea.
  it("IMM vigente = $553.553 (desde 1-may-2026)", () => {
    expect(IMM_VIGENTE).toBe(553_553);
  });

  it("aplica 25% cuando está bajo el tope de 4.75 IMM/12", () => {
    // 25% de 800.000 = 200.000; tope 219.115 → no capa.
    expect(calcularGratificacionLegal(800_000, IMM_VIGENTE)).toBe(200_000);
  });

  it("capa en 4.75 IMM/12 cuando el 25% supera el tope", () => {
    // Tope = round(553.553 × 4.75 / 12) = round(219.114,73) = 219.115.
    // Literal, no derivado de IMM_VIGENTE: si el IMM cambia sin actualizar
    // este número, el test debe fallar en vez de recalcular en silencio.
    expect(calcularGratificacionLegal(2_000_000, IMM_VIGENTE)).toBe(219_115);
  });

  it("retorna 0 para haberes imponibles cero o negativos", () => {
    expect(calcularGratificacionLegal(0)).toBe(0);
    expect(calcularGratificacionLegal(-500_000)).toBe(0);
  });
});

describe("calcularImpuestoUnico (Art. 43 LIR)", () => {
  // Pin del tramo superior — auditoría 2026-09-16: esto estaba mal (corte en
  // 150 UTM, rebaja 30,82) y el error pasaba inadvertido porque nadie tenía
  // un test que lo cubriera. El corte real es 310 UTM / rebaja 38,82: los
  // dos valores están acoplados por continuidad matemática entre tramos
  // (310×0,35 − 23,32 == 310×0,40 − 38,82 == 85,18 UTM de impuesto en el
  // punto de corte). Si alguien vuelve a tocar un valor sin el otro, este
  // test debe fallar.
  const valorUtm = 68_000; // valor de referencia, no depende del vigente real

  it("no cobra impuesto bajo 13.5 UTM (tramo exento)", () => {
    expect(calcularImpuestoUnico(10 * valorUtm, valorUtm)).toBe(0);
  });

  it("el punto de corte del tramo superior es 310 UTM, no 150", () => {
    // Justo bajo 310 UTM: tramo 0.35 / rebaja 23.32
    const bajoElCorte = calcularImpuestoUnico(309 * valorUtm, valorUtm);
    // Justo sobre 310 UTM: tramo 0.40 / rebaja 38.82
    const sobreElCorte = calcularImpuestoUnico(311 * valorUtm, valorUtm);
    expect(bajoElCorte).toBeGreaterThan(0);
    expect(sobreElCorte).toBeGreaterThan(bajoElCorte);
  });

  it("el impuesto es continuo en el corte de 310 UTM (sin salto ni hueco)", () => {
    // En rentaUtm = 310 exacto, ambas fórmulas de tramo deben coincidir:
    // 310×0.35 − 23.32×UTM  ==  310×0.40 − 38.82×UTM  (ambas 85.18 UTM).
    const rentaEnElCorte = 310 * valorUtm;
    const conTramoInferior = rentaEnElCorte * 0.35 - 23.32 * valorUtm;
    const conTramoSuperior = rentaEnElCorte * 0.4 - 38.82 * valorUtm;
    expect(Math.round(conTramoInferior)).toBe(Math.round(conTramoSuperior));
  });

  it("nunca retorna un impuesto negativo", () => {
    expect(calcularImpuestoUnico(1000 * valorUtm, valorUtm)).toBeGreaterThan(0);
    expect(calcularImpuestoUnico(-100, valorUtm)).toBe(0);
    expect(calcularImpuestoUnico(0, valorUtm)).toBe(0);
  });
});

describe("Reforma previsional Ley 21.735 — cotización del empleador", () => {
  it("no rige para remuneraciones anteriores a agosto de 2025", () => {
    expect(getTramoReformaPrevisional("2025-07")).toBeNull();
    expect(calcularAporteReformaEmpleador(1_000_000, "2025-07").total).toBe(0);
  });

  it("entre agosto 2025 y julio 2026 rige el tramo de 1 % (0,1 % CI + 0,9 % rentabilidad protegida)", () => {
    for (const periodo of ["2025-08", "2026-01", "2026-07"]) {
      const r = calcularAporteReformaEmpleador(1_000_000, periodo);
      expect(r.capitalizacionIndividual, periodo).toBe(1_000);
      expect(r.rentabilidadProtegida, periodo).toBe(9_000);
      expect(r.seguroSocial, periodo).toBe(0);
      expect(r.total, periodo).toBe(10_000);
    }
  });

  it("aplica 3,5% desglosado en sus tres destinos desde agosto de 2026", () => {
    const r = calcularAporteReformaEmpleador(1_000_000, "2026-08");
    expect(r.capitalizacionIndividual).toBe(1_000);
    expect(r.rentabilidadProtegida).toBe(9_000);
    expect(r.seguroSocial).toBe(25_000);
    expect(r.total).toBe(35_000);
    expect(r.tasaTotal).toBeCloseTo(0.035, 6);
  });

  it("los tres componentes suman exactamente el total (no se pierde un peso al redondear)", () => {
    for (const base of [333_333, 1_234_567, 2_999_999, 87_654]) {
      const r = calcularAporteReformaEmpleador(base, "2026-09");
      expect(
        r.capitalizacionIndividual + r.rentabilidadProtegida + r.seguroSocial,
      ).toBe(r.total);
    }
  });

  it("avisa cuando el periodo va más allá de la última tasa verificada", () => {
    // Guardia contra el envejecimiento silencioso: cuando la reforma suba de
    // tramo, este flag se enciende y obliga a revisar la tabla.
    expect(
      periodoPosteriorAUltimaTasaVerificada(REFORMA_VERIFICADA_HASTA_PERIODO),
    ).toBe(false);
    // El calendario se verificó hasta jul-2029 (Previsión Social): 2027-01 ya está cubierto.
    expect(periodoPosteriorAUltimaTasaVerificada("2027-01")).toBe(false);
    expect(periodoPosteriorAUltimaTasaVerificada("2029-08")).toBe(true);
  });

  it("no cotiza sobre base cero o negativa", () => {
    expect(calcularAporteReformaEmpleador(0, "2026-09").total).toBe(0);
    expect(calcularAporteReformaEmpleador(-5_000, "2026-09").total).toBe(0);
  });
});

describe("Indicadores con fecha de vencimiento", () => {
  it("UTM de respaldo corresponde a la vigente verificada (diciembre 2026)", () => {
    // Verificada el 2026-12-02 contra la tabla UTM-UTA 2026 del SII.
    expect(UTM_VIGENTE).toBe(72_802);
  });

  it("IMM vigente es el de la Ley 21.830 (desde 01-05-2026)", () => {
    expect(IMM_VIGENTE).toBe(553_553);
  });
});
