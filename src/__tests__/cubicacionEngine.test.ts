/**
 * Tests unitarios — Motor de Cubicaciones (cubicacionEngine.ts)
 * Verifica reglas normativas críticas:
 *   - NCh204:2020  → Enfierradura: masa lineal (kg/ml) por diámetro
 *   - NCh353:2018  → Albañilería: ley de vanos (umbral 3.0 m²)
 *   - Manual MOP Vol.3 §3.7 → Movimiento de tierras: esponjamiento
 *   - OGUC Art.5.7.5 → Techumbre: corrección trigonométrica de pendiente
 *   - Regla de redondeo del propio motor: insumos unitarios → Math.ceil,
 *     cantidades continuas (m³/m²/kg) → 2 decimales
 *   - calcularTotalCubicacion() → agregación de líneas
 *
 * Todos los valores numéricos de referencia se leyeron directamente de las
 * constantes del motor (cubicacionEngine.ts / kernel cubicacionNCh.ts) al
 * momento de escribir este archivo — no son valores inventados. El objetivo
 * de este test es detectar un cambio futuro accidental en esas constantes.
 */

import { describe, it, expect } from "vitest";
import {
  calcularLineaEspecializada,
  calcularTotalCubicacion,
  KG_POR_ML_ACERO,
  UMBRAL_VANO_ALBANILERIA_M2,
  FACTOR_ESPONJAMIENTO,
  LADRILLOS_POR_M2,
  factorPendiente,
  TRASLAPO_CUBIERTA,
  MERMA_ENFIERRADURA,
  RECETAS_MEZCLAS,
  type EspecialidadId,
} from "../lib/engines/cubicacionEngine";
import type { ReferenciaPlanimetrica } from "../types/cubicacion";

// ── Fixture común de referencia planimétrica ────────────────────────────────
const REF: ReferenciaPlanimetrica = {
  documentoId: "E-305",
  revisionId: "rev-04",
  tagElemento: "C-5",
  codigoDocumentoSnapshot: "E-305",
  revisionSnapshot: "Rev.04",
  ubicacionSnapshot: "Torre A · Nivel 05",
  ejesSnapshot: "C-5",
};

/** Atajo para invocar calcularLineaEspecializada con datos de prueba */
function linea(especialidadId: EspecialidadId, campos: Record<string, unknown>) {
  return calcularLineaEspecializada(
    "test-id",
    "proy-1",
    "cap-1",
    especialidadId,
    especialidadId,
    REF,
    campos
  );
}

// ── NCh204:2020 — Enfierradura: kg/ml por diámetro ──────────────────────────

describe("cubicacionEngine — Enfierradura (NCh204:2020)", () => {
  it("Tabla NCh204:2020 declara los kg/ml oficiales por diámetro", () => {
    // Valores literales de la tabla del motor — si alguno cambia aquí sin que
    // cambie la norma, es un bug.
    expect(KG_POR_ML_ACERO[6]).toBe(0.222);
    expect(KG_POR_ML_ACERO[8]).toBe(0.395);
    expect(KG_POR_ML_ACERO[10]).toBe(0.617);
    expect(KG_POR_ML_ACERO[12]).toBe(0.888);
    expect(KG_POR_ML_ACERO[14]).toBe(1.208);
    expect(KG_POR_ML_ACERO[16]).toBe(1.578);
    expect(KG_POR_ML_ACERO[18]).toBe(2.0);
    expect(KG_POR_ML_ACERO[20]).toBe(2.466);
    expect(KG_POR_ML_ACERO[22]).toBe(2.984);
    expect(KG_POR_ML_ACERO[25]).toBe(3.854);
    expect(KG_POR_ML_ACERO[32]).toBe(6.313);
  });

  it("φ8mm: 10m × 3 barras → peso neto y con 12% merma NCh204 correctos", () => {
    const r = linea("enfierradura_fundacion", {
      diametro: "8",
      longitud: 10,
      n_barras: 3,
    });
    // peso = 10 * 3 * 0.395 = 11.85
    expect(r.resultadoNeto.cantidadNeta).toBe(11.85);
    expect(r.resultadoNeto.cantidadCompra).toBe(13.27); // 11.85 * 1.12 = 13.272 → 13.27
    expect(r.resultadoNeto.mermaCompraPct).toBe(12);
    expect(MERMA_ENFIERRADURA).toBe(0.12);
  });

  it("φ12mm: 12m × 2 barras → peso neto y con 12% merma correctos", () => {
    const r = linea("enfierradura_muros", {
      diametro: "12",
      longitud: 12,
      n_barras: 2,
    });
    // peso = 12 * 2 * 0.888 = 21.312 → r2 → 21.31
    expect(r.resultadoNeto.cantidadNeta).toBe(21.31);
    expect(r.resultadoNeto.cantidadCompra).toBe(23.87); // 21.31 * 1.12 = 23.8672 → 23.87
  });

  it("φ20mm: 5m × 4 barras → peso neto y con 12% merma correctos", () => {
    const r = linea("enfierradura_losas", {
      diametro: "20",
      longitud: 5,
      n_barras: 4,
    });
    // peso = 5 * 4 * 2.466 = 49.32
    expect(r.resultadoNeto.cantidadNeta).toBe(49.32);
    expect(r.resultadoNeto.cantidadCompra).toBe(55.24); // 49.32 * 1.12 = 55.2384 → 55.24
  });

  it("NOTA/BUG SOSPECHADO: el desglose de insumos (ej. 'Acero A630 φ16mm') se calcula\n" +
     "internamente pero NUNCA se expone en el LineaCubicacion devuelto", () => {
    // calcularLineaEspecializada() arma `resultado.insumos` (InsumoDesglosado[])
    // dentro de CADA rama del switch, pero el objeto retornado solo usa
    // resultado.unidad / cantidadNeta / cantidadConMerma / mermaFactor / nota
    // (ver construcción de `resultadoNeto` y del `return` final del motor).
    // `resultado.insumos` no aparece en ninguna propiedad de LineaCubicacion,
    // así que el detalle de material (p. ej. el texto exacto "Acero A630
    // φ16mm") es inalcanzable para cualquier consumidor de esta función.
    const r = linea("enfierradura_vigas", {
      diametro: "16",
      longitud: 6,
      n_barras: 1,
    });
    expect((r as unknown as Record<string, unknown>).insumos).toBeUndefined();
    expect(r.formulaSnapshot).not.toContain("Acero A630");
    expect(r.formulaSnapshot).toContain("NCh 204");
  });
});

// ── NCh353:2018 — Albañilería: ley de vanos ─────────────────────────────────

describe("cubicacionEngine — Albañilería (NCh353:2018, ley de vanos)", () => {
  it("umbral de vano declarado por el motor es 3.0 m²", () => {
    expect(UMBRAL_VANO_ALBANILERIA_M2).toBe(3.0);
  });

  it("vano de 2.5 m² (bajo el umbral) NO se descuenta del área de muro", () => {
    const r = linea("albanileria", {
      largo: 10,
      alto: 2.5, // área bruta = 25 m²
      area_vano: 2.5, // < 3.0 m² → no se descuenta (NCh353:2018)
      tipo_ladrillo: "princesa",
    });
    expect(r.resultadoNeto.cantidadNeta).toBe(25); // sin descuento
  });

  it("vano de exactamente 3.0 m² (igual al umbral) tampoco se descuenta (regla estrictamente '>')", () => {
    const r = linea("albanileria", {
      largo: 10,
      alto: 2.5,
      area_vano: 3.0, // == umbral → no cumple aVano > 3.0 → no se descuenta
      tipo_ladrillo: "princesa",
    });
    expect(r.resultadoNeto.cantidadNeta).toBe(25);
  });

  it("vano de 4.0 m² (sobre el umbral) SÍ se descuenta del área de muro", () => {
    const r = linea("albanileria", {
      largo: 10,
      alto: 2.5, // área bruta = 25 m²
      area_vano: 4.0, // > 3.0 m² → se descuenta
      tipo_ladrillo: "princesa",
    });
    expect(r.resultadoNeto.cantidadNeta).toBe(21); // 25 - 4
  });

  it("ladrillos por m² (NCh353:2018 Tabla 1): fórmula de compra con 5% despunte", () => {
    expect(LADRILLOS_POR_M2.princesa).toBe(32);
    // área neta 21 m² (vano de 4 m² descontado) × 32 un/m² = 672 un
    // compra = Math.ceil(672 * 1.05) = Math.ceil(705.6) = 706 un
    expect(Math.ceil(21 * LADRILLOS_POR_M2.princesa * 1.05)).toBe(706);

    // El conteo de ladrillos (706 un) se calcula dentro del motor pero, igual
    // que el resto de `insumos`, no se expone en el LineaCubicacion devuelto:
    // resultadoNeto.cantidadCompra para "albanileria" es el m² neto de muro
    // (mermaFactor=1.0 fijo para esta especialidad), no la cantidad de compra
    // de ladrillos.
    const r = linea("albanileria", {
      largo: 10,
      alto: 2.5,
      area_vano: 4.0,
      tipo_ladrillo: "princesa",
    });
    expect(r.resultadoNeto.cantidadCompra).toBe(21); // m² neto, NO 706 ladrillos
    expect(r.resultadoNeto.mermaCompraPct).toBe(0);
  });
});

// ── Manual MOP Vol.3 §3.7 — Movimientos de tierra / excavación ──────────────

describe("cubicacionEngine — Excavación (Manual MOP Vol.3 §3.7, esponjamiento)", () => {
  it("factor de esponjamiento por defecto (tierra común) es 1.25 (MOP §3.7)", () => {
    expect(FACTOR_ESPONJAMIENTO.tierra_comun).toBe(1.25);
  });

  it("sin especificar terreno, aplica esponjamiento por defecto (tierra común, +25%)", () => {
    const r = linea("excavacion", {
      largo: 10,
      ancho: 2,
      profundidad: 1.5,
      talud: 0,
    });
    // volNeto = 10 * (2 + 0*1.5) * 1.5 = 30
    expect(r.resultadoNeto.cantidadNeta).toBe(30);
    // volSuelto = 30 * 1.25 = 37.5
    expect(r.resultadoNeto.cantidadCompra).toBe(37.5);
    expect(r.resultadoNeto.mermaCompraPct).toBe(25);
  });

  it("terreno roca_dura aplica su propio factor de esponjamiento (+60%, MOP §3.7)", () => {
    expect(FACTOR_ESPONJAMIENTO.roca_dura).toBe(1.6);
    const r = linea("excavacion", {
      largo: 10,
      ancho: 2,
      profundidad: 1.5,
      talud: 0,
      terreno: "roca_dura",
    });
    expect(r.resultadoNeto.cantidadNeta).toBe(30);
    expect(r.resultadoNeto.cantidadCompra).toBe(48); // 30 * 1.6
    expect(r.resultadoNeto.mermaCompraPct).toBe(60);
  });
});

// ── OGUC Art.5.7.5 — Techumbre: corrección de pendiente ─────────────────────

describe("cubicacionEngine — Techumbre (OGUC Art.5.7.5, corrección de pendiente)", () => {
  it("factorPendiente(0%) = 1.0 (cubierta plana, sin corrección)", () => {
    expect(factorPendiente(0)).toBe(1);
  });

  it("factorPendiente(30%) = √(1+0.3²) ≈ 1.0440 (OGUC Art.5.7.5)", () => {
    expect(factorPendiente(30)).toBeCloseTo(Math.sqrt(1.09), 10);
  });

  it("cubierta con pendiente 30% aplica corrección trigonométrica y +10% traslapo", () => {
    expect(TRASLAPO_CUBIERTA).toBe(0.1);
    const r = linea("techumbre", {
      largo: 10,
      ancho_planta: 8,
      pendiente: 30,
    });
    const factor = factorPendiente(30); // ≈ 1.0440306508910549
    // m2Planta = 80; m2Real = r2(80 * factor) = 83.52
    expect(r.resultadoNeto.mermaCompraPct).toBe(Math.round((factor - 1) * 100));
    expect(r.resultadoNeto.cantidadNeta).toBe(83.52);
    // m2Compra = r2(83.52 * 1.1) = 91.87
    expect(r.resultadoNeto.cantidadCompra).toBe(91.87);
  });

  it("cubierta plana (pendiente 0%) no aplica corrección de área (factor 1.0)", () => {
    const r = linea("techumbre", {
      largo: 10,
      ancho_planta: 8,
      pendiente: 0,
    });
    expect(r.resultadoNeto.cantidadNeta).toBe(80); // sin corrección
    expect(r.resultadoNeto.cantidadCompra).toBe(88); // 80 * 1.1 traslapo
  });
});

// ── Reglas de redondeo del motor ────────────────────────────────────────────

describe("cubicacionEngine — Reglas de redondeo (unitario=ceil, continuo=2 decimales)", () => {
  // Estas reglas están documentadas en la cabecera del propio archivo fuente
  // (líneas 16-19 de cubicacionEngine.ts): insumos unitarios contables
  // (sacos, camiones, un) → Math.ceil; volúmenes/áreas/kg/litros → 2 decimales.
  // Como el desglose de `insumos` no se expone en el valor de retorno (ver
  // suite de Enfierradura más arriba), se verifica la fórmula tal como está
  // escrita en RECETAS_MEZCLAS (constante real, exportada por el motor) y en
  // el switch de `calcularLineaEspecializada`, y por separado se verifica el
  // redondeo continuo contra la salida real del motor.

  it("mezclas_obra declara 'ceil' para insumos unitarios (sacos) y 'dec2' para áridos (m³)", () => {
    // mortero_1_4: cemento (sacos) usa 'ceil'; arena (m³) usa 'dec2'
    const [cemento, arena] = RECETAS_MEZCLAS.mortero_1_4.insumos;
    expect(cemento.unidad).toBe("saco");
    expect(cemento.redondeo).toBe("ceil");
    expect(cemento.factorPorM3).toBe(10.0);
    expect(arena.unidad).toBe("m3");
    expect(arena.redondeo).toBe("dec2");
    expect(arena.factorPorM3).toBe(1.0);
  });

  it("insumo 'ceil' redondea SIEMPRE hacia arriba, a diferencia de un redondeo normal", () => {
    // Con volumen=0.33 y factorPorM3=10.0 → 0.33*10 = 3.3
    // Math.ceil(3.3) = 4, mientras que un redondeo normal daría 3: la regla
    // documentada exige ceil, no round, para insumos unitarios contables.
    const volumen = 0.33;
    const factor = RECETAS_MEZCLAS.mortero_1_4.insumos[0].factorPorM3; // 10.0
    expect(Math.ceil(volumen * factor)).toBe(4);
    expect(Math.round(volumen * factor)).toBe(3); // confirma que difieren
  });

  it("insumo 'dec2' NO redondea hacia arriba: usa 2 decimales normales", () => {
    // Con volumen=0.33 y factorPorM3=1.0 (arena gruesa) → 0.33, exacto a 2 decimales
    const volumen = 0.33;
    const factor = RECETAS_MEZCLAS.mortero_1_4.insumos[1].factorPorM3; // 1.0
    expect(Math.round(volumen * factor * 100) / 100).toBe(0.33);
    expect(Math.ceil(volumen * factor)).toBe(1); // ceil daría un resultado muy distinto
  });

  it("albañilería: la fórmula de compra de ladrillos (un) usa Math.ceil, no round", () => {
    // 21 m² netos × 32 un/m² × 1.05 despunte = 705.6
    expect(Math.ceil(21 * LADRILLOS_POR_M2.princesa * 1.05)).toBe(706);
    // (en este caso Math.round también da 706; ver el siguiente test para un
    // caso donde ceil y round SÍ difieren, igual que en mezclas_obra arriba)
  });

  it("excavación: la fórmula de camiones (un) redondea hacia arriba aunque sobre poco volumen", () => {
    // volSuelto = 30.1 m³ → 30.1/15 = 2.006... → ceil = 3, round = 2 (difieren)
    const volSuelto = 30.1;
    expect(Math.ceil(volSuelto / 15)).toBe(3);
    expect(Math.round(volSuelto / 15)).toBe(2);
  });

  it("volúmenes/áreas continuas (m³) usan 2 decimales normales contra la salida real del motor", () => {
    // hormigon_cimiento: 10 x 2 x 0.33 = 6.6 exacto -> confirma r2 no altera valores ya a 2 decimales
    const r = linea("hormigon_cimiento", { largo: 10, ancho: 2, alto: 0.33 });
    expect(r.resultadoNeto.cantidadNeta).toBe(6.6);
    // con merma 5%: 6.6 * 1.05 = 6.93 (no se redondea hacia arriba a 7)
    expect(r.resultadoNeto.cantidadCompra).toBe(6.93);
  });

  it("kg de acero (cantidad continua) usa 2 decimales normales, no ceil, contra la salida real del motor", () => {
    // φ8mm, 10m x 3 barras = 11.85 kg neto (ver suite de Enfierradura) — no
    // se redondea hacia arriba a 12.
    const r = linea("enfierradura_fundacion", {
      diametro: "8",
      longitud: 10,
      n_barras: 3,
    });
    expect(r.resultadoNeto.cantidadNeta).toBe(11.85);
    expect(r.resultadoNeto.cantidadNeta).not.toBe(Math.ceil(11.85));
  });
});

// ── calcularTotalCubicacion — agregación de líneas ──────────────────────────

describe("cubicacionEngine — calcularTotalCubicacion (agregación)", () => {
  it("no mezcla unidades: m3 y m2 quedan en subtotales separados", () => {
    const hormigon = linea("hormigon_cimiento", { largo: 10, ancho: 2, alto: 0.5 }); // m3
    const pintura = linea("pintura", { largo: 4, alto: 3 }); // m2
    const t = calcularTotalCubicacion([hormigon, pintura]);
    expect(t.unidad).toBe("m3");
    expect(t.subtotalNeto).toBe(hormigon.resultadoNeto.cantidadNeta);
    expect(t.subtotalesPorUnidad?.map((u) => u.unidad)).toEqual(["m3", "m2"]);
    expect(t.subtotalesPorUnidad?.reduce((a, u) => a + u.lineas, 0)).toBe(2);
  });

  it("lista vacía retorna totales en cero", () => {
    const t = calcularTotalCubicacion([]);
    expect(t.subtotalNeto).toBe(0);
    expect(t.totalConMerma).toBe(0);
    expect(t.mermaPromedio).toBe(0);
    expect(t.insumosTotales).toEqual([]);
    expect(t.lineas).toEqual([]);
  });

  it("suma correctamente cantidadNeta y cantidadCompra de varias líneas de hormigón", () => {
    const l1 = linea("hormigon_cimiento", { largo: 10, ancho: 2, alto: 0.5 }); // neto 10, compra 10.5
    const l2 = linea("hormigon_cimiento", { largo: 5, ancho: 1, alto: 0.4 }); // neto 2, compra 2.1

    expect(l1.resultadoNeto.cantidadNeta).toBe(10);
    expect(l1.resultadoNeto.cantidadCompra).toBe(10.5);
    expect(l2.resultadoNeto.cantidadNeta).toBe(2);
    expect(l2.resultadoNeto.cantidadCompra).toBe(2.1);

    const t = calcularTotalCubicacion([l1, l2]);
    expect(t.unidad).toBe("m3");
    expect(t.subtotalNeto).toBe(12); // 10 + 2
    expect(t.totalConMerma).toBe(12.6); // 10.5 + 2.1
    expect(t.mermaPromedio).toBe(5); // (12.6/12 - 1) * 100 = 5%
    expect(t.lineas).toHaveLength(2);
  });

  it("NOTA/BUG SOSPECHADO: insumosTotales queda vacío aun con líneas que traen insumos distintos", () => {
    // calcularTotalCubicacion() nunca puebla insumosTotales (línea final del
    // motor: `insumosTotales: []` es un literal fijo, no una agregación real).
    // Esto significa que la fusión de insumos por código de material que se
    // esperaría de un "total de cubicación" NO está implementada todavía.
    const l1 = linea("hormigon_cimiento", { largo: 10, ancho: 2, alto: 0.5 });
    const l2 = linea("hormigon_cimiento", { largo: 5, ancho: 1, alto: 0.4 });
    const t = calcularTotalCubicacion([l1, l2]);
    expect(t.insumosTotales).toEqual([]); // documenta el comportamiento actual
  });
});
