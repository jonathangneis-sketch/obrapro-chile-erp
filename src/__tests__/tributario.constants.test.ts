/**
 * ObraPro Chile — Centinela de Constantes Tributarias
 *
 * PROPÓSITO: Prevenir regresiones donde las tasas tributarias vuelvan a
 * hardcodearse en archivos de lógica de negocio.
 *
 * REGLAS que este test verifica:
 * 1. Las tasas tienen los valores legales correctos para el año en curso.
 * 2. La función `getRetencionHonorariosTasa` resuelve correctamente por año.
 * 3. El tabla de escalada tiene todas las tasas futuras previstas.
 *
 * ⚠️  BOMBA DE TIEMPO: Si este test falla en año > 2028, significa que alguien
 *     olvidó actualizar RETENCION_HONORARIOS_POR_AÑO. No deshabilitar este
 *     test — corregir la tabla.
 */
import { describe, it, expect } from "vitest";
import {
  IVA_TASA,
  IVA_DIVISOR_BRUTO,
  RETENCION_HONORARIOS_POR_AÑO,
  getRetencionHonorariosTasa,
  RETENCION_SUBCONTRATO_MAX_PCT,
} from "@/lib/kernel/constants/tributario";

describe("Constantes Tributarias Canónicas", () => {
  // ── IVA ──────────────────────────────────────────────────────────────────────

  it("IVA_TASA es 19% (DL 825)", () => {
    expect(IVA_TASA).toBe(0.19);
  });

  it("IVA_DIVISOR_BRUTO es 1.19 (para extraer neto de bruto)", () => {
    expect(IVA_DIVISOR_BRUTO).toBeCloseTo(1.19, 10);
  });

  it("IVA redondeo: 100.000 neto → 19.000 IVA", () => {
    expect(Math.round(100_000 * IVA_TASA)).toBe(19_000);
  });

  // ── Retención Honorarios ─────────────────────────────────────────────────────

  it("tabla de tasas cubre 2024 → 2028+", () => {
    expect(Object.keys(RETENCION_HONORARIOS_POR_AÑO).map(Number).sort()).toEqual(
      [2024, 2025, 2026, 2027, 2028]
    );
  });

  it("tasa 2026 es 15.25% (vigente desde 01-ene-2026, Ley 21.133)", () => {
    expect(getRetencionHonorariosTasa(new Date("2026-06-15"))).toBe(0.1525);
  });

  it("tasa 2027 es 16%", () => {
    expect(getRetencionHonorariosTasa(new Date("2027-01-01"))).toBe(0.16);
  });

  it("tasa 2028 es 17% (tasa final de la ley)", () => {
    expect(getRetencionHonorariosTasa(new Date("2028-01-01"))).toBe(0.17);
  });

  it("año futuro no conocido → aplica la tasa más reciente (fallback seguro)", () => {
    // Si no se actualiza la tabla en 2029, aplica 0.17 (no crashea, no aplica 0%).
    expect(getRetencionHonorariosTasa(new Date("2035-01-01"))).toBe(0.17);
  });

  it("año pasado → aplica la tasa más antigua conocida", () => {
    expect(getRetencionHonorariosTasa(new Date("2020-01-01"))).toBe(0.1375);
  });

  it("⚠️ CENTINELA: el año actual tiene una tasa configurada", () => {
    const currentYear = new Date().getFullYear();
    const maxConfiguredYear = Math.max(
      ...Object.keys(RETENCION_HONORARIOS_POR_AÑO).map(Number)
    );
    // Si el año actual supera el máximo configurado, alguien debe actualizar la tabla.
    expect(currentYear).toBeLessThanOrEqual(maxConfiguredYear + 1);
  });

  // ── Retención Subcontrato ────────────────────────────────────────────────────

  it("RETENCION_SUBCONTRATO_MAX_PCT es 15% (Art. 183-C CT, Ley 20.123)", () => {
    expect(RETENCION_SUBCONTRATO_MAX_PCT).toBe(15);
  });
});
