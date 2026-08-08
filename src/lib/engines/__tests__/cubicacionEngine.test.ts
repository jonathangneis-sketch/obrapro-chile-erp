/**
 * Tests de cubicacionEngine.ts — el motor de cálculo más grande de los 9
 * módulos de ingeniería (1.068 líneas) y, hasta esta sesión, el único sin
 * cobertura directa (existía `cubicacionCoherencia.test.ts`, pero verifica
 * paridad entre dos motores, no las fórmulas contra la norma).
 *
 * ── Regla de estos tests: los esperados NO se derivan de las constantes del
 * motor ────────────────────────────────────────────────────────────────────
 * Una primera versión de este archivo importaba las constantes normativas
 * (FACTOR_ESPONJAMIENTO, MERMA_ENFIERRADURA, KG_POR_ML_ACERO, etc.) del propio
 * `cubicacionEngine` para calcular el valor esperado — es decir, comparaba la
 * salida del motor contra sí mismo. Eso no prueba nada: si alguien cambia mal
 * una constante en `kernel/normativa/cubicacionNCh.ts` (por ejemplo
 * `tierra_comun: 1.25` → `1.35`), el test se recalcula con el valor nuevo y
 * sigue "pasando".
 *
 * Aquí los valores están escritos a mano, verificados contra
 * `kernel/normativa/cubicacionNCh.ts` (que cita su fuente normativa línea por
 * línea: NCh204, NCh353, Manual MOP Vol.3, OGUC Art.5.7.5) — así un cambio
 * accidental en esa constante hace fallar el test, en vez de pasar en
 * silencio.
 */

import { describe, it, expect } from "vitest";
import {
  calcularLineaEspecializada,
  calcularTotalCubicacion,
  crearLineaVacia,
  factorPendiente,
  FACTOR_ESPONJAMIENTO,
  FACTOR_COMPACTACION,
  KG_POR_ML_ACERO,
  LADRILLOS_POR_M2,
  UMBRAL_VANO_ALBANILERIA_M2,
  MERMA_HORMIGON,
  TRASLAPO_CUBIERTA,
} from "../cubicacionEngine";

// ── Contrato normativo: pin de las constantes contra su valor citado ────────
// Si esto falla, alguien cambió una constante de cubicación sin actualizar
// este test — es la señal de alarma, no un obstáculo a silenciar.
describe("Contrato normativo (kernel/normativa/cubicacionNCh.ts)", () => {
  it("Manual MOP Vol.3 §3.7 — esponjamiento tierra común: 1.25", () => {
    expect(FACTOR_ESPONJAMIENTO.tierra_comun).toBe(1.25);
  });
  it("MOP §3.703 — compactación base granular: 1.30", () => {
    expect(FACTOR_COMPACTACION.base_granular).toBe(1.3);
  });
  it("NCh204:2006 Tabla 2 — masa lineal φ12mm: 0.888 kg/ml", () => {
    expect(KG_POR_ML_ACERO[12]).toBe(0.888);
  });
  it("NCh353:2000 Tabla 1 — ladrillo princesa: 32 un/m²", () => {
    expect(LADRILLOS_POR_M2.princesa).toBe(32);
  });
  it("NCh353:2000 — umbral de descuento de vano: 3.0 m²", () => {
    expect(UMBRAL_VANO_ALBANILERIA_M2).toBe(3.0);
  });
  it("práctica CL — merma de colocación de hormigón: 5%", () => {
    expect(MERMA_HORMIGON).toBe(0.05);
  });
  it("práctica CL — traslapo de compra en cubiertas: 10%", () => {
    expect(TRASLAPO_CUBIERTA).toBe(0.1);
  });
});

describe("cubicacionEngine — cálculo por especialidad", () => {
  it("excavación (Manual MOP §3.7): V = largo × (ancho + talud×prof) × prof", () => {
    const res = calcularLineaEspecializada("excavacion", {
      largo: 10,
      ancho: 2,
      profundidad: 3,
      talud: 0.5,
      terreno: "tierra_comun",
    });
    // V = 10 × (2 + 0.5×3) × 3 = 10 × 3.5 × 3 = 105 m³ banco
    expect(res.resultado.cantidadNeta).toBe(105);
    // Esponjamiento tierra_comun = 1.25 (pinned arriba) → 105 × 1.25 = 131.25
    expect(res.resultado.cantidadConMerma).toBe(131.25);
    // Camiones de 15 m³: ceil(131.25 / 15) = ceil(8.75) = 9
    const camiones = res.resultado.insumos.find((i) =>
      i.material.includes("Camiones"),
    );
    expect(camiones?.cantidad).toBe(9);
    expect(camiones?.unidad).toBe("un");
  });

  it("hormigón: volumen neto + 5% merma de colocación (práctica CL)", () => {
    const res = calcularLineaEspecializada("hormigon", {
      largo: 10,
      ancho: 2,
      alto: 0.5,
    });
    // V = 10 × 2 × 0.5 = 10 m³
    expect(res.resultado.cantidadNeta).toBe(10);
    // +5% merma → 10 × 1.05 = 10.5
    expect(res.resultado.cantidadConMerma).toBe(10.5);
  });

  it("mezclas_obra — receta estuco 1:3: 18 sacos cemento/m³ + 1.1 m³ arena/m³", () => {
    const res = calcularLineaEspecializada("mezclas_obra", {
      tipo_mezcla: "estuco_1_3",
      volumen: 2.5,
    });
    expect(res.resultado.cantidadNeta).toBe(2.5);

    const cemento = res.resultado.insumos.find((i) =>
      i.material.includes("Cemento"),
    );
    const arena = res.resultado.insumos.find((i) =>
      i.material.includes("Arena"),
    );
    // Cemento redondea hacia arriba (sacos completos): ceil(2.5 × 18) = 45
    expect(cemento?.cantidad).toBe(45);
    expect(cemento?.unidad).toBe("saco");
    // Arena a 2 decimales: 2.5 × 1.1 = 2.75
    expect(arena?.cantidad).toBe(2.75);
    expect(arena?.unidad).toBe("m3");
  });

  it("moldajes: m² de contacto y m²/uso según reutilizaciones", () => {
    const res = calcularLineaEspecializada("moldajes", {
      largo: 10,
      alto: 3,
      usos: 3,
    });
    // m² = 10 × 3 = 30; m²/uso = 30 / 3 = 10
    expect(res.resultado.cantidadNeta).toBe(30);
    expect(res.resultado.cantidadConMerma).toBe(10);
  });

  it("enfierradura φ12mm (NCh204): kg neto + 12% merma por despuntes", () => {
    const res = calcularLineaEspecializada("enfierradura", {
      diametro: "12",
      largo: 6,
      cantidad: 10,
    });
    // Longitud total = 6m × 10 barras = 60 ml
    // kg neto = 60 × 0.888 kg/ml (NCh204 Tabla 2, pinned arriba) = 53.28
    expect(res.resultado.cantidadNeta).toBe(53.28);
    // +12% merma NCh204 (despuntes y empalmes) → 53.28 × 1.12 = 59.6736 → 59.67
    expect(res.resultado.cantidadConMerma).toBe(59.67);
  });

  it("albañilería (NCh353) — vano > 3 m² SÍ se descuenta", () => {
    const res = calcularLineaEspecializada("albanileria", {
      largo: 10,
      alto: 3, // 30 m² bruto
      area_vano: 4, // > umbral 3.0 m² → se descuenta
      tipo_ladrillo: "princesa",
    });
    // 30 - 4 = 26 m² neto
    expect(res.resultado.cantidadNeta).toBe(26);
    // 26 m² × 32 un/m² (NCh353, pinned arriba) × 1.05 merma corte = 873.6 → ceil → 874
    expect(res.resultado.insumos[0].cantidad).toBe(874);
  });

  it("albañilería (NCh353) — vano ≤ 3 m² NO se descuenta", () => {
    const res = calcularLineaEspecializada("albanileria", {
      largo: 10,
      alto: 3, // 30 m² bruto
      area_vano: 2, // ≤ umbral 3.0 m² → no se descuenta
      tipo_ladrillo: "princesa",
    });
    // Sin descuento: 30 m² neto (no 30 - 2)
    expect(res.resultado.cantidadNeta).toBe(30);
  });

  it("techumbre (OGUC Art.5.7.5): corrección trigonométrica de pendiente", () => {
    const res = calcularLineaEspecializada("techumbre", {
      largo: 10,
      ancho_planta: 5,
      pendiente: 30, // 30%
    });
    // factorPendiente(30%) = √(1 + 0.3²) = √1.09 ≈ 1.04403
    // m² planta = 50 → m² real = 50 × 1.04403 ≈ 52.2015 → 52.2
    expect(res.resultado.cantidadNeta).toBe(52.2);
    // +10% traslapo (práctica CL) → 52.2 × 1.1 = 57.42
    expect(res.resultado.cantidadConMerma).toBe(57.42);
  });

  it("factorPendiente(): fórmula exacta √(1+p²), no una tabla", () => {
    // Verifica la implementación contra la fórmula documentada en
    // cubicacionNCh.ts, independiente de cualquier caso de uso.
    expect(factorPendiente(0)).toBe(1);
    expect(factorPendiente(100)).toBeCloseTo(Math.SQRT2, 10); // 45°
    expect(factorPendiente(30)).toBeCloseTo(Math.sqrt(1.09), 10);
  });

  it("pintura: litros = ceil(m² × manos ÷ rendimiento)", () => {
    const res = calcularLineaEspecializada("pintura", {
      largo: 10,
      alto: 3,
      manos: 2,
      rendimiento: 10,
    });
    expect(res.resultado.cantidadNeta).toBe(30);
    // ceil((30 × 2) / 10) = ceil(6) = 6
    expect(res.resultado.insumos[0].cantidad).toBe(6);
  });

  it("pavimento_vial (MOP §3.703): compactado → suelto en pozo", () => {
    const res = calcularLineaEspecializada("pavimento_vial", {
      largo: 100,
      ancho: 5,
      espesor: 0.2,
      tipo_base: "base_granular",
    });
    // m³ compactado = 100 × 5 × 0.2 = 100
    expect(res.resultado.cantidadNeta).toBe(100);
    // ×1.30 compactación (pinned arriba) → 130
    expect(res.resultado.cantidadConMerma).toBe(130);
  });

  it("obras_hidraulicas: volumen simple sin merma", () => {
    const res = calcularLineaEspecializada("obras_hidraulicas", {
      largo: 50,
      seccion: 2,
    });
    expect(res.resultado.cantidadNeta).toBe(100);
    expect(res.resultado.cantidadConMerma).toBe(100);
  });
});

describe("calcularTotalCubicacion", () => {
  it("consolida insumos repetidos por material+unidad, no los duplica", () => {
    const l1 = calcularLineaEspecializada("mezclas_obra", {
      tipo_mezcla: "estuco_1_3",
      volumen: 2.5, // cemento 45 sacos, arena 2.75 m³
    });
    const l2 = calcularLineaEspecializada("mezclas_obra", {
      tipo_mezcla: "estuco_1_3",
      volumen: 1.5, // cemento 27 sacos, arena 1.65 m³
    });

    const total = calcularTotalCubicacion([l1, l2]);

    expect(total.subtotalNeto).toBe(4.0); // 2.5 + 1.5
    expect(total.insumosTotales.length).toBe(2); // consolidado, no 4 líneas

    const cemento = total.insumosTotales.find((i) =>
      i.material.includes("Cemento"),
    );
    const arena = total.insumosTotales.find((i) =>
      i.material.includes("Arena"),
    );
    expect(cemento?.cantidad).toBe(72); // 45 + 27
    expect(arena?.cantidad).toBe(4.4); // 2.75 + 1.65
  });

  it("array vacío no lanza excepción y devuelve ceros", () => {
    const total = calcularTotalCubicacion([]);
    expect(total.subtotalNeto).toBe(0);
    expect(total.totalConMerma).toBe(0);
    expect(total.insumosTotales).toEqual([]);
  });
});

describe("crearLineaVacia", () => {
  it("usa los defaults de la plantilla y resultado en cero", () => {
    const vacia = crearLineaVacia("excavacion");
    expect(vacia.especialidad).toBe("excavacion");
    expect(vacia.resultado.cantidadNeta).toBe(0);
    // Defaults reales de PLANTILLAS.excavacion: talud=0 explícito,
    // terreno="tierra_comun" (primera opción de OPC_TERRENO).
    expect(vacia.campos["talud"]).toBe(0);
    expect(vacia.campos["terreno"]).toBe("tierra_comun");
  });
});
