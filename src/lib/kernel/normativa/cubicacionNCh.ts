/**
 * OBRAPRO CHILE — KERNEL NORMATIVO · Cubicación de obras de edificación
 * ============================================================================
 * FUENTE ÚNICA de constantes normativas de cubicación. Todo motor que cubique
 * (cubicacionEngine, fachada CubicacionEngine legada, futuros módulos BIM)
 * DEBE importar desde aquí. Prohibido duplicar estos valores.
 *
 * Normativa:
 *   NCh204:2006     → Acero para hormigón — masa lineal por diámetro
 *   NCh353:2018     → Cubicación de obras de edificación (cantidades netas, ley de vanos)
 *   NCh430/NCh1156  → Cuantías referenciales de armadura y estructura presupuesto
 *   Manual MOP Vol.3 §3.7 / §3.703 → Esponjamiento y compactación
 *   OGUC Art.5.7.5  → Corrección de pendiente en cubiertas
 *
 * ⚠ Regla CLAUDE.md: NO modificar estos valores sin verificar contra la norma
 *   chilena vigente. Cada constante cita su fuente.
 */

// ── Tipos compartidos ─────────────────────────────────────────────────────────

export type DiametroAcero = 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20 | 22 | 25 | 32;
export type TipoTerreno =
  | "tierra_comun"
  | "tierra_arcillosa"
  | "roca_blanda"
  | "roca_dura"
  | "arena"
  | "grava";
export type TipoLadrillo = "princesa" | "fiscal" | "estructural" | "perforado";
export type TipoBase =
  | "base_granular"
  | "sub_base"
  | "carpeta_asfaltica"
  | "solado";

// ── NCh204:2006 — Acero ───────────────────────────────────────────────────────

/**
 * NCh204:2006 Tabla 2 — Masa lineal acero A630-420H por diámetro nominal (kg/ml).
 * Fórmula base: m = φ²/162.2 para φ en mm; valores de tabla oficial.
 */
export const KG_POR_ML_ACERO: Record<DiametroAcero, number> = {
  6: 0.222,
  8: 0.395,
  10: 0.617,
  12: 0.888,
  14: 1.208,
  16: 1.578,
  18: 2.0,
  20: 2.466,
  22: 2.984,
  25: 3.854,
  32: 6.313,
};

/** NCh204 — Merma típica por despuntes y empalmes: 12% */
export const MERMA_ENFIERRADURA = 0.12;

/**
 * Densidad nominal del acero estructural (kg/m³). Valor físico universal usado
 * por CINTAC / ICHA para calcular el "peso teórico" de cualquier perfil:
 *   peso_lineal (kg/m) = área_sección (m²) × 7850
 *                      = desarrollo_plancha (m) × espesor (m) × 7850   (plegados)
 * Fuente: NCh203 / práctica siderúrgica (CAP-CINTAC). Permite cubicar acero sin
 * depender de un catálogo pagado: basta la geometría de la sección.
 */
export const DENSIDAD_ACERO_KG_M3 = 7850;

/** Merma de acero estructural por despuntes de fabricación (práctica CL): 5%. */
export const MERMA_ACERO_ESTRUCTURAL = 0.05;

/**
 * Cuantías referenciales de armadura por elemento (kg/m³) — NCh430 / práctica
 * de diseño CL. Son valores de ESTIMACIÓN para cubicación temprana; el cálculo
 * definitivo lo da el proyecto de cálculo estructural (NCh433).
 */
export const ARMADURA_KG_M3 = {
  losa: 85, // losa maciza bidireccional
  viga: 120, // viga rectangular
  pilar: 150, // pilar cuadrado
  fundacion: 80, // fundación corrida
  zapata: 60, // zapata aislada
} as const;

// ── NCh353:2018 — Cantidades Geométricas Netas y Ley de Vanos ───────────────

/** 
 * NCh353:2018 - Las cubicaciones son estrictamente "Cantidades Geométricas Netas".
 * Las mermas NO se incluyen en la cubicación, se deben trasladar al Presupuesto (APU).
 * Los valores de merma de este archivo se mantienen como constante de referencia para el APU.
 */

/** NCh353:2018 — Umbral de vano bajo el cual NO se descuenta superficie de albañilería (m²). */
export const UMBRAL_VANO_ALBANILERIA_M2 = 3.0;

/** NCh353:2018 — Umbral de vano bajo el cual NO se descuenta superficie de moldaje (m²). */
export const UMBRAL_VANO_MOLDAJE_M2 = 3.0;

/** NCh353:2018 — Umbral de vano/vacío bajo el cual NO se descuenta volumen de hormigón (m³). */
export const UMBRAL_VANO_HORMIGON_M3 = 0.05;

/** NCh353:2018 — Sobre-ancho mínimo recomendado para excavaciones con moldaje (metros). */
export const SOBRE_ANCHO_EXCAVACION_M = 0.6;

/** NCh353:2018 Tabla 1 — Unidades de ladrillo por m² de muro (aparejo normal, junta 1 cm). */
export const LADRILLOS_POR_M2: Record<TipoLadrillo, number> = {
  princesa: 32,
  fiscal: 38,
  estructural: 28,
  perforado: 36,
};

/**
 * Equivalencia por espesor de muro (compatibilidad fachada legada):
 *   12 cm → aparejo soga ladrillo princesa (NCh353 Tabla 1: 32 un/m²)
 *   20 cm → aparejo tizón (práctica INN: 25 un/m²)
 *   25 cm → muro doble (práctica INN: 20 un/m²)
 * Para nuevos desarrollos usar LADRILLOS_POR_M2 por tipo, no por espesor.
 */
export const LADRILLOS_POR_ESPESOR: Record<number, number> = {
  12: LADRILLOS_POR_M2.princesa,
  20: 25,
  25: 20,
};

/** NCh353:2018 — Merma referencial general (solo para uso en APU, NO en cubicación geométrica) */
export const MERMA_MINIMA_NCH353 = 0.05;

/** Merma de colocación de hormigón en obra (práctica CL, ≥ mínimo NCh353): 5% */
export const MERMA_HORMIGON = 0.05;

/** Merma de revestimiento cerámico por cortes (práctica CL): 10% */
export const MERMA_CERAMICO = 0.1;

/** Merma de ladrillo por cortes (práctica CL, ≥ mínimo NCh353): 5% */
export const MERMA_LADRILLO = 0.05;

// ── Manual MOP Vol. 3 — Movimiento de tierras y bases ────────────────────────

/**
 * Manual de Carreteras MOP Vol. 3 §3.7 — Factor de esponjamiento por terreno.
 * Aplicar sobre volumen banco (neto) para obtener volumen suelto de retiro.
 */
export const FACTOR_ESPONJAMIENTO: Record<TipoTerreno, number> = {
  tierra_comun: 1.25,
  tierra_arcillosa: 1.3,
  roca_blanda: 1.4,
  roca_dura: 1.6,
  arena: 1.15,
  grava: 1.2,
};

/** Esponjamiento por defecto cuando no se declara terreno: tierra común (MOP §3.7). */
export const ESPONJAMIENTO_DEFAULT = FACTOR_ESPONJAMIENTO.tierra_comun;

/**
 * MOP §3.703 — Factor de compra sobre volumen compactado de diseño.
 * El material en pozo/cantera viene suelto y se compacta en obra.
 */
export const FACTOR_COMPACTACION: Record<TipoBase, number> = {
  base_granular: 1.3,
  sub_base: 1.25,
  carpeta_asfaltica: 1.2,
  solado: 1.15,
};

// ── OGUC Art.5.7.5 — Cubiertas ────────────────────────────────────────────────

/**
 * Factor de corrección de pendiente para m² reales de cubierta.
 * factorPendiente(p%) = √(1 + p²) con p = pendiente/100.
 * Equivalente exacto a 1/cos(θ) con θ = atan(p) — misma geometría.
 */
export function factorPendiente(pendientePct: number): number {
  const p = pendientePct / 100;
  return Math.sqrt(1 + p * p);
}

/** Convierte ángulo de cubierta (grados) a pendiente porcentual. */
export function anguloAPendientePct(anguloGrados: number): number {
  return Math.tan((anguloGrados * Math.PI) / 180) * 100;
}

/** Traslapo de compra en cubiertas (práctica CL): +10% */
export const TRASLAPO_CUBIERTA = 0.1;
