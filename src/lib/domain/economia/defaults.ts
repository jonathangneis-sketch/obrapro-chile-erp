/**
 * OBRAPRO CHILE — DOMINIO ECONÓMICO · Defaults y validación
 *
 * Valores por defecto de la configuración económica organizacional.
 * Son el punto de partida versionable — NUNCA deben usarse directamente
 * en cálculos de producción sin pasar por configuracionEconomicaService,
 * que resuelve la versión vigente (global u override de proyecto).
 *
 * Leyes sociales: no hay un porcentaje oficial. El mínimo legal se calcula en
 * `leyesSocialesTrazables.ts`; el 65 % es solo el valor de partida de ObraPro.
 */

import { ConfiguracionEconomica, ConfiguracionEconomicaError } from "./tipos";
import { errorLineaDesglose } from "./costosIndirectos";

// ---------------------------------------------------------------------------
// RANGOS DE VALIDACIÓN
// ---------------------------------------------------------------------------

/** Rangos de leyes sociales (decimal). 0.20 es académico — no usar en obra real. */
export const RANGO_LEYES_SOCIALES = {
  /** Mínimo absoluto (solo cargas legales directas — uso académico únicamente). */
  minAcademico: 0.2,
  /**
   * Bajo esto se advierte: ≈ gratificación + cotizaciones + feriado con un sueldo
   * bajo el tope de gratificación, sin indemnización (`calcularLeyesSocialesLegales`).
   */
  minProfesional: 0.44,
  /** Valor de partida de ObraPro, sin fuente oficial: cada empresa lo ajusta. */
  default: 0.65,
  /** Valor alto de referencia de ObraPro, sin fuente oficial. */
  obraCivil: 0.75,
  /** Máximo razonable para obra con muchos días no productivos. */
  max: 0.85,
} as const;

/** Rango razonable para porcentajes del cierre (0–100). */
export const RANGO_PCT_CIERRE = { min: 0, max: 60 } as const;

/** Valores de IVA admitidos (DL 825): 19% afecto, 0% exento. */
export const IVA_VALIDOS = [0, 19] as const;

// ---------------------------------------------------------------------------
// CONFIGURACIÓN DEFAULT (versión 1 — semilla organizacional)
// ---------------------------------------------------------------------------

export const CONFIGURACION_ECONOMICA_DEFAULT: ConfiguracionEconomica = {
  version: 1,
  ambito: "global",
  // 65 %: valor de partida, sin fuente oficial.
  leyesSocialesPct: RANGO_LEYES_SOCIALES.default,
  // Default trazable y simple: todos los % sobre Costo Directo.
  gastosGenerales: { pct: 12, base: "CD" },
  imprevistos: { pct: 3, base: "CD" },
  utilidad: { pct: 8, base: "CD" },
  ivaPct: 19,
  vigenciaDesde: "2026-01-01T00:00:00.000Z",
  actualizadoPor: "sistema",
  razon: "Configuración semilla de ObraPro: porcentajes orientativos sin respaldo normativo; ajustar según contrato.",
  fuentes: [
    "Gastos generales, imprevistos y utilidad: valores semilla de ObraPro, sin fuente normativa (verificar y ajustar por contrato).",
    "Leyes sociales: rango orientativo de ObraPro, sin fuente verificada.",
    "DL 825 Art. 14 — IVA 19%",
  ],
};

// ---------------------------------------------------------------------------
// VALIDACIÓN DE DOMINIO
// ---------------------------------------------------------------------------

/**
 * Valida una configuración económica antes de versionarla o usarla.
 * @throws ConfiguracionEconomicaError
 */
export function validarConfiguracionEconomica(c: ConfiguracionEconomica): void {
  if (
    c.leyesSocialesPct < RANGO_LEYES_SOCIALES.minAcademico ||
    c.leyesSocialesPct > RANGO_LEYES_SOCIALES.max
  ) {
    throw new ConfiguracionEconomicaError(
      "LEYES_SOCIALES_FUERA_DE_RANGO",
      "leyesSocialesPct",
      `Leyes sociales ${(c.leyesSocialesPct * 100).toFixed(0)}% fuera de rango ` +
        `(${RANGO_LEYES_SOCIALES.minAcademico * 100}%–${RANGO_LEYES_SOCIALES.max * 100}%).`,
    );
  }

  for (const [campo, p] of [
    ["gastosGenerales", c.gastosGenerales],
    ["imprevistos", c.imprevistos],
    ["utilidad", c.utilidad],
  ] as const) {
    if (p.pct < RANGO_PCT_CIERRE.min || p.pct > RANGO_PCT_CIERRE.max) {
      throw new ConfiguracionEconomicaError(
        "PCT_FUERA_DE_RANGO",
        campo,
        `${campo}: ${p.pct}% fuera de rango (${RANGO_PCT_CIERRE.min}–${RANGO_PCT_CIERRE.max}%).`,
      );
    }
  }

  for (const linea of c.desgloseIndirectosYGG ?? []) {
    const error = errorLineaDesglose(linea);
    if (error) {
      throw new ConfiguracionEconomicaError("LINEA_DESGLOSE_INVALIDA", "desgloseIndirectosYGG", error);
    }
  }

  if (!(IVA_VALIDOS as readonly number[]).includes(c.ivaPct)) {
    throw new ConfiguracionEconomicaError(
      "IVA_INVALIDO",
      "ivaPct",
      `IVA ${c.ivaPct}% inválido. Valores admitidos: ${IVA_VALIDOS.join(", ")} (DL 825).`,
    );
  }

  if (!c.razon?.trim()) {
    throw new ConfiguracionEconomicaError(
      "RAZON_REQUERIDA",
      "razon",
      "Toda versión de configuración requiere una razón de cambio (auditoría).",
    );
  }
}
