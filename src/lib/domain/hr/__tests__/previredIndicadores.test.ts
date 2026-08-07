/**
 * Tests — Indicadores previsionales (tasas AFP, topes imponibles,
 * cesantía, gratificación legal). Valores esperados calculados a mano
 * contra las constantes vigentes declaradas en previredIndicadores.ts
 * (fuente Previred / Superintendencia de Pensiones / DT, jul-2026).
 */
import { describe, it, expect } from "vitest";
import {
  getTasaAFP,
  aplicarTopeImponible,
  getTasaCesantiaTrabajador,
  getTasaCesantiaEmpleador,
  calcularGratificacionLegal,
  TASAS_AFP_VIGENTES,
  TOPE_IMPONIBLE_UF,
  IMM_VIGENTE,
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
      expect(t.tasaTotal).toBeGreaterThanOrEqual(0.10);
      expect(t.tasaTotal).toBeLessThan(0.12);
    }
  });
});

describe("aplicarTopeImponible", () => {
  const valorUF = 71_506; // UF 30-jun-2026 (Previred)

  it("no afecta una renta bajo el tope", () => {
    expect(aplicarTopeImponible(5_000_000, TOPE_IMPONIBLE_UF, valorUF)).toBe(5_000_000);
  });

  it("capa una renta sobre el tope (90 UF)", () => {
    const topeClp = 90 * valorUF; // 6.435.540
    expect(aplicarTopeImponible(8_000_000, TOPE_IMPONIBLE_UF, valorUF)).toBe(topeClp);
  });

  it("una renta exactamente en el tope no cambia", () => {
    const topeClp = 90 * valorUF;
    expect(aplicarTopeImponible(topeClp, TOPE_IMPONIBLE_UF, valorUF)).toBe(topeClp);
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
