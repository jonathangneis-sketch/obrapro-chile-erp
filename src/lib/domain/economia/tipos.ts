/**
 * OBRAPRO CHILE — DOMINIO ECONÓMICO · Tipos
 *
 * Configuración económica de dominio: leyes sociales, gastos generales,
 * utilidad, imprevistos e IVA como REGLA DE NEGOCIO PARAMETRIZABLE,
 * versionada y auditable (no constantes hardcodeadas).
 *
 * Estructura del precio: Costo Directo + Costos Indirectos de obra = Costo de
 * obra; + Gastos Generales de la empresa + Imprevistos + Utilidad = Precio
 * neto; + IVA. Costos indirectos y gastos generales son conceptos distintos
 * (ver `costosIndirectos.ts`).
 *
 * Normativa:
 *  - NCh 1156        — Solo ordena y designa partidas en especificaciones técnicas;
 *                      NO define gastos generales, imprevistos, utilidad ni IVA
 *  - NCh 353         — Cubicaciones (mermas)
 *  - CT Arts. 41–68 · DL 3.500/1980 · Ley 16.744 · Ley 19.728 (leyes sociales)
 *  - DL 825 Art. 14  — IVA 19%
 */

import type { LineaDesglose, ResultadoDesglose } from "./costosIndirectos";

// ---------------------------------------------------------------------------
// BASES DE CÁLCULO
// ---------------------------------------------------------------------------

/**
 * Base sobre la cual se aplica un porcentaje del cierre financiero.
 * Default del sistema: todos los % sobre Costo Directo ("CD") — práctica
 * estándar chilena en licitaciones (trazable y simple). Si un mandante exige
 * otra base (ej: utilidad sobre el costo total), se configura por proyecto.
 *
 * Los códigos se conservan por compatibilidad con lo guardado; "GG" incluye
 * los costos indirectos de obra cuando están itemizados:
 *   CD                 → costo directo
 *   CD_GG              → costo total: CD + costos indirectos + gastos generales
 *   CD_GG_IMPREVISTOS  → costo total + imprevistos
 */
export type BaseCalculo =
  | "CD" // Costo Directo
  | "CD_GG" // CD + Costos Indirectos + Gastos Generales
  | "CD_GG_IMPREVISTOS"; // CD + CI + GG + Imprevistos

/** Porcentaje parametrizable con su base de cálculo. */
export interface ParametroPorcentual {
  /** Porcentaje expresado 0–100 (ej: 12 = 12%). */
  pct: number;
  /** Base sobre la que se aplica el porcentaje. */
  base: BaseCalculo;
}

// ---------------------------------------------------------------------------
// CONFIGURACIÓN ECONÓMICA (versionada)
// ---------------------------------------------------------------------------

export type AmbitoConfiguracion = "global" | "proyecto";

/**
 * Configuración económica de dominio. Inmutable una vez versionada:
 * cada edición crea una nueva versión con autor y razón (auditoría).
 * Cada presupuesto guarda un SNAPSHOT de la configuración usada,
 * garantizando reproducibilidad del cierre financiero.
 */
export interface ConfiguracionEconomica {
  /** Versión incremental (1, 2, 3…). */
  version: number;
  /** Ámbito: defaults organizacionales o override de un proyecto. */
  ambito: AmbitoConfiguracion;
  /** Solo si ambito === "proyecto". */
  proyectoId?: string;

  /**
   * Factor de leyes sociales sobre jornal bruto, DECIMAL (0.65 = 65%).
   * Rango profesional: 0.40–0.85. Ver detalle CChC/ONDAC en defaults.ts.
   */
  leyesSocialesPct: number;

  /**
   * Gastos Generales como % del CD. Solo se usa si NO hay desglose itemizado
   * (`desgloseIndirectosYGG` vacío o ausente): es el modo simple/heredado, en
   * el que el % agrupa indirectos y gastos generales sin distinguirlos.
   */
  gastosGenerales: ParametroPorcentual;
  /**
   * Desglose itemizado de los costos indirectos de obra y de los gastos
   * generales de la empresa. Si tiene líneas, ambos montos salen de aquí y el
   * `pct` de arriba se ignora. Ver `costosIndirectos.ts`.
   */
  desgloseIndirectosYGG?: LineaDesglose[];
  /** Imprevistos — default 3% sobre CD (semilla ObraPro configurable, sin respaldo normativo). */
  imprevistos: ParametroPorcentual;
  /** Utilidad — default 8% sobre CD; base configurable por proyecto. */
  utilidad: ParametroPorcentual;

  /** IVA en % sobre el subtotal neto final (DL 825) — 19 o 0 (exento). */
  ivaPct: number;

  // — Trazabilidad —
  /** ISO-8601 desde cuándo rige esta versión. */
  vigenciaDesde: string;
  /** UID del autor del cambio. */
  actualizadoPor: string;
  /** Razón del cambio (obligatoria — auditoría). */
  razon: string;
  /** Referencias normativas / fuentes de los valores. */
  fuentes?: string[];
}

// ---------------------------------------------------------------------------
// CIERRE FINANCIERO (resultado de cálculo puro)
// ---------------------------------------------------------------------------

export interface LineaCierre {
  /** Porcentaje aplicado (0–100). */
  pct: number;
  /** Base usada para el cálculo. */
  base: BaseCalculo;
  /** Monto de la base en CLP. */
  montoBase: number;
  /** Monto resultante en CLP (redondeado). */
  monto: number;
}

/**
 * Cierre financiero (cascada ObraPro, no definida por la NCh 1156):
 * CD → +Costos indirectos = Costo de obra → +GG → +Imprevistos → +Utilidad
 * → Subtotal Neto → +IVA → Total.
 */
export interface CierreFinancieroDetallado {
  costoDirecto: number;
  /**
   * Costos indirectos de obra. Solo con desglose itemizado; en el modo simple
   * es 0 (el % único de GG los incluye). `pct` es el % EFECTIVO sobre el CD.
   */
  costosIndirectos: LineaCierre;
  /** Costo de obra = costo directo + costos indirectos. */
  costoObra: number;
  /**
   * Gastos generales de la empresa. Con desglose, `pct` es el % EFECTIVO
   * sobre el CD (monto / CD), no un parámetro.
   */
  gastosGenerales: LineaCierre;
  /** Desglose itemizado (indirectos y GG por grupo y línea), si existe. */
  desglose?: ResultadoDesglose;
  imprevistos: LineaCierre;
  utilidad: LineaCierre;
  subtotalNeto: number;
  ivaPct: number;
  montoIva: number;
  totalPresupuesto: number;
  /** Snapshot de la configuración usada (reproducibilidad). */
  configuracionAplicada: Pick<
    ConfiguracionEconomica,
    | "version"
    | "ambito"
    | "gastosGenerales"
    | "desgloseIndirectosYGG"
    | "imprevistos"
    | "utilidad"
    | "ivaPct"
  >;
}

// ---------------------------------------------------------------------------
// ERRORES DE DOMINIO
// ---------------------------------------------------------------------------

export class ConfiguracionEconomicaError extends Error {
  constructor(
    public code:
      | "PCT_FUERA_DE_RANGO"
      | "LEYES_SOCIALES_FUERA_DE_RANGO"
      | "IVA_INVALIDO"
      | "RAZON_REQUERIDA"
      | "COSTO_DIRECTO_INVALIDO"
      | "LINEA_DESGLOSE_INVALIDA",
    public field: string,
    message: string,
  ) {
    super(message);
    this.name = "ConfiguracionEconomicaError";
  }
}
