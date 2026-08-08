/**
 * OBRAPRO CHILE — Tests de coherencia constructiva de cubicación
 * ============================================================================
 * Garantiza que la fachada legada (CubicacionEngine) y el motor moderno
 * (cubicacionEngine) produzcan resultados normativos IDÉNTICOS, ambos
 * alimentados por el kernel normativo único (kernel/normativa/cubicacionNCh).
 *
 * Normativa validada: NCh204:2006 · NCh353:2000 · Manual MOP Vol.3 · OGUC 5.7.5
 */

import { describe, it, expect } from "vitest";
import { CubicacionEngine } from "../cubicacion";
import {
  calcularLineaEspecializada,
  KG_POR_ML_ACERO,
  LADRILLOS_POR_M2,
  FACTOR_ESPONJAMIENTO,
  UMBRAL_VANO_ALBANILERIA_M2,
  factorPendiente,
} from "../cubicacionEngine";
import {
  ESPONJAMIENTO_DEFAULT,
  LADRILLOS_POR_ESPESOR,
  MERMA_ENFIERRADURA,
  anguloAPendientePct,
} from "@/lib/kernel/normativa/cubicacionNCh";

// ── NCh353: ley de vanos ──────────────────────────────────────────────────────

describe("NCh353 — Ley de vanos (coherencia entre motores)", () => {
  it("vano ≤ 3 m² NO se descuenta en la fachada legada", () => {
    const r = CubicacionEngine.calcAlbanileria({
      tipo: "albanileria_ladrillo",
      largo: 5,
      alto: 2.5,
      areaVanos: 2.0,
      espesorCm: 12,
    });
    expect(r.cantidadNeta).toBeCloseTo(12.5, 2); // 5×2.5 sin descuento
  });

  it("vano > 3 m² SÍ se descuenta en la fachada legada", () => {
    const r = CubicacionEngine.calcAlbanileria({
      tipo: "albanileria_ladrillo",
      largo: 5,
      alto: 2.5,
      areaVanos: 4.0,
      espesorCm: 12,
    });
    expect(r.cantidadNeta).toBeCloseTo(8.5, 2); // 12.5 − 4
  });

  it("motor moderno aplica el mismo umbral (3 m²)", () => {
    const conVanoChico = calcularLineaEspecializada("albanileria", {
      largo: 5,
      alto: 2.5,
      area_vano: 2.0,
      tipo_ladrillo: "princesa",
    });
    const conVanoGrande = calcularLineaEspecializada("albanileria", {
      largo: 5,
      alto: 2.5,
      area_vano: 4.0,
      tipo_ladrillo: "princesa",
    });
    expect(conVanoChico.resultado.cantidadNeta).toBeCloseTo(12.5, 2);
    expect(conVanoGrande.resultado.cantidadNeta).toBeCloseTo(8.5, 2);
  });

  it("ambos motores comparten el umbral del kernel", () => {
    expect(UMBRAL_VANO_ALBANILERIA_M2).toBe(3.0);
  });
});

// ── NCh353: ladrillos por m² ──────────────────────────────────────────────────

describe("NCh353 — Unidades de ladrillo por m²", () => {
  it("espesor 12 cm equivale a princesa (32 un/m²) en ambos motores", () => {
    expect(LADRILLOS_POR_ESPESOR[12]).toBe(LADRILLOS_POR_M2.princesa);
    expect(LADRILLOS_POR_M2.princesa).toBe(32);
  });

  it("fachada legada cuenta ladrillos con valor del kernel", () => {
    const r = CubicacionEngine.calcAlbanileria({
      tipo: "albanileria_ladrillo",
      largo: 2,
      alto: 1,
      espesorCm: 12,
    });
    const ladrillos = r.subitems?.[0];
    // 2 m² × 32 un/m² × 1.05 merma = 67.2 → ceil 68
    expect(ladrillos?.cantidad).toBe(Math.ceil(2 * 32 * 1.05));
  });
});

// ── MOP §3.7: esponjamiento ───────────────────────────────────────────────────

describe("Manual MOP §3.7 — Esponjamiento", () => {
  it("default de la fachada = tierra común del kernel (1.25)", () => {
    expect(ESPONJAMIENTO_DEFAULT).toBe(FACTOR_ESPONJAMIENTO.tierra_comun);
    const r = CubicacionEngine.calcMovTierra({
      tipo: "movimiento_tierra_excavacion",
      largo: 10,
      ancho: 2,
      alto: 1,
    });
    expect(r.cantidadTotal).toBeCloseTo(20 * 1.25, 2);
  });

  it("motor moderno: mismo volumen suelto para tierra común", () => {
    const linea = calcularLineaEspecializada("excavacion", {
      largo: 10,
      ancho: 2,
      profundidad: 1,
      talud: 0,
      terreno: "tierra_comun",
    });
    expect(linea.resultado.cantidadConMerma).toBeCloseTo(25.0, 2);
  });

  it("override explícito del factor sigue respetándose (compatibilidad)", () => {
    const r = CubicacionEngine.calcMovTierra({
      tipo: "movimiento_tierra_excavacion",
      largo: 10,
      ancho: 2,
      alto: 1,
      factorEsponjamiento: 1.4,
    });
    expect(r.cantidadTotal).toBeCloseTo(28.0, 2);
  });
});

// ── OGUC 5.7.5: pendiente de cubierta ─────────────────────────────────────────

describe("OGUC Art.5.7.5 — Corrección de pendiente", () => {
  it("factorPendiente(√(1+p²)) ≡ 1/cos(θ) — una sola geometría", () => {
    for (const angulo of [10, 22, 30, 45]) {
      const porCoseno = 1 / Math.cos((angulo * Math.PI) / 180);
      const porKernel = factorPendiente(anguloAPendientePct(angulo));
      expect(porKernel).toBeCloseTo(porCoseno, 10);
    }
  });

  it("fachada legada y motor moderno dan la misma área real de cubierta", () => {
    const legado = CubicacionEngine.calcTechumbre({
      tipo: "techumbre_inclinada",
      largo: 10,
      ancho: 8,
      anguloGrados: 22,
    });
    const moderno = calcularLineaEspecializada("techumbre", {
      largo: 10,
      ancho_planta: 8,
      pendiente: anguloAPendientePct(22),
    });
    expect(legado.cantidadNeta).toBeCloseTo(moderno.resultado.cantidadNeta, 1);
  });
});

// ── NCh204: acero ─────────────────────────────────────────────────────────────

describe("NCh204:2006 — Enfierradura", () => {
  it("masa lineal de tabla oficial (φ²/162.2)", () => {
    expect(KG_POR_ML_ACERO[12]).toBeCloseTo(0.888, 3);
    expect(KG_POR_ML_ACERO[25]).toBeCloseTo(3.854, 3);
    for (const [diam, kgml] of Object.entries(KG_POR_ML_ACERO)) {
      expect(kgml).toBeCloseTo(Number(diam) ** 2 / 162.2, 1);
    }
  });

  it("merma 12% por despuntes aplicada en el motor moderno", () => {
    const linea = calcularLineaEspecializada("enfierradura", {
      diametro: "12",
      largo: 10,
      cantidad: 10,
    });
    // 100 ml × 0.888 = 88.8 kg neto → ×1.12 = 99.46 kg compra
    expect(linea.resultado.cantidadNeta).toBeCloseTo(88.8, 1);
    expect(linea.resultado.cantidadConMerma).toBeCloseTo(
      88.8 * (1 + MERMA_ENFIERRADURA),
      1,
    );
  });
});

// ── Hormigón ──────────────────────────────────────────────────────────────────

describe("Hormigón — merma de colocación coherente", () => {
  it("ambos motores aplican +5% sobre el volumen neto", () => {
    const legado = CubicacionEngine.calcHormigon({
      tipo: "losa_hormigon",
      largo: 5,
      ancho: 4,
      alto: 0.15,
    });
    const moderno = calcularLineaEspecializada("hormigon", {
      largo: 5,
      ancho: 4,
      alto: 0.15,
    });
    expect(legado.cantidadNeta).toBeCloseTo(moderno.resultado.cantidadNeta, 2);
    expect(legado.cantidadTotal).toBeCloseTo(
      moderno.resultado.cantidadConMerma,
      2,
    );
  });
});
