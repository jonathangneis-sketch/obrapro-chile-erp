/**
 * OBRAPRO CHILE — Indicadores previsionales (Previred / Superintendencia de
 * Pensiones / Dirección del Trabajo / ISL)
 *
 * FUENTE ÚNICA DE VERDAD para las tasas y topes previsionales usados en
 * liquidaciones de sueldo, el archivo formato 105 de Previred y la
 * estimación de costo previsional del empleador.
 *
 * Antes de este módulo existían 3 implementaciones independientes del mismo
 * cálculo con tasas distintas entre sí (src/app/dashboard/rrhh/liquidaciones,
 * previred-mutual y src/lib/services/PreviredService.ts) — auditoría
 * 2026-07-17. Se consolidan aquí.
 *
 * ⚠️ VIGENCIA: valores verificados el 2026-07-17 contra fuentes oficiales.
 * La tasa de comisión de cada AFP la publica Previred MENSUALMENTE — no es
 * una constante normativa fija como el 10% obligatorio (DL 3.500). El tope
 * imponible y el IMM se reajustan por ley (anual/semestral). Estos valores
 * DEBEN revisarse periódicamente contra el boletín de indicadores
 * previsionales de Previred antes de procesar remuneraciones reales; este
 * módulo no sustituye la validación de un contador o asesor previsional.
 *
 * Fuentes (consultadas 2026-07-17):
 *  - Tope imponible 2026: https://www.spensiones.cl/portal/institucional/594/w3-article-16921.html
 *  - Tasas AFP julio 2026: https://www.previred.com/wp-content/uploads/2026/06/Indicadores-Previsionales-Previred-Junio-2026.pdf
 *  - IMM vigente: https://www.dt.gob.cl/portal/1628/w3-article-60141.html
 *  - Mutual/SIS: https://www.isl.gob.cl/cotizaciones/
 */

// ---------------------------------------------------------------------------
// AFP — tasa total trabajador (10% obligatorio DL 3.500 + comisión AFP)
// ---------------------------------------------------------------------------

export interface TasaAFP {
  /** Nombre normalizado en minúsculas — mismas claves que PreviredService.mapAfp(). */
  clave: string;
  nombre: string;
  /** Tasa total de cargo del trabajador, decimal (0.1068 = 10.68%). */
  tasaTotal: number;
  /** Código oficial para Previred / LRE */
  codigo: string;
}

/**
 * Tasas totales (10% + comisión) para cotizaciones a pagar julio 2026
 * (remuneraciones devengadas junio 2026). Fuente: boletín Previred.
 * Reconfirmar mensualmente — la comisión de cada AFP puede cambiar.
 */
export const TASAS_AFP_VIGENTES: TasaAFP[] = [
  { clave: "capital", nombre: "Capital", tasaTotal: 0.1144, codigo: "03" },
  { clave: "cuprum", nombre: "Cuprum", tasaTotal: 0.1144, codigo: "05" },
  { clave: "habitat", nombre: "Habitat", tasaTotal: 0.1127, codigo: "09" },
  { clave: "modelo", nombre: "Modelo", tasaTotal: 0.1058, codigo: "34" },
  { clave: "planvital", nombre: "PlanVital", tasaTotal: 0.1116, codigo: "29" },
  { clave: "provida", nombre: "Provida", tasaTotal: 0.1145, codigo: "08" },
  { clave: "uno", nombre: "Uno", tasaTotal: 0.1046, codigo: "33" },
];

/**
 * Busca la tasa AFP por nombre (case-insensitive, tolera acentos/espacios
 * básicos). Retorna `null` si no coincide con ninguna AFP conocida — el
 * llamador NUNCA debe adivinar una tasa por defecto en silencio: un
 * descuento previsional mal calculado es un problema legal, no cosmético.
 */
export function getTasaAFP(nombreAFP: string | undefined | null): TasaAFP | null {
  if (!nombreAFP) return null;
  // Rango Unicode de marcas diacríticas combinantes (U+0300–U+036F),
  // construido con codePointAt para evitar caracteres invisibles ambiguos
  // en el código fuente.
  const inicioRango = String.fromCharCode(0x0300);
  const finRango = String.fromCharCode(0x036f);
  const RANGO_DIACRITICOS = new RegExp(`[${inicioRango}-${finRango}]`, "g");
  const norm = nombreAFP
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(RANGO_DIACRITICOS, ""); // quita tildes (los nombres de AFP no tienen, pero por robustez)
  return TASAS_AFP_VIGENTES.find((t) => t.clave === norm) ?? null;
}

// ---------------------------------------------------------------------------
// Topes imponibles 2026 (Superintendencia de Pensiones)
// ---------------------------------------------------------------------------

/** Tope imponible AFP, salud y mutual (Ley 16.744) — 90,0 UF vigente 2026. */
export const TOPE_IMPONIBLE_UF = 90.0;

/** Tope imponible seguro de cesantía (Ley 19.728) — 135,2 UF vigente 2026. */
export const TOPE_IMPONIBLE_CESANTIA_UF = 135.2;

/**
 * Aplica el tope imponible a una renta en CLP. Por sobre el tope, la renta
 * excedente no paga cotización (DL 3.500 Art. 16 / Ley 16.744 / Ley 19.728).
 * `valorUF` debe ser el valor del día vigente — ver
 * src/lib/precios/indicadoresChile.ts (obtenerIndicadoresChile) para
 * obtenerlo en vivo desde mindicador.cl/Banco Central.
 */
export function aplicarTopeImponible(
  rentaImponible: number,
  topeUF: number,
  valorUF: number,
): number {
  if (rentaImponible <= 0 || valorUF <= 0) return Math.max(0, rentaImponible);
  const topeClp = topeUF * valorUF;
  return Math.min(rentaImponible, topeClp);
}

// ---------------------------------------------------------------------------
// Salud (Ley 18.469 Fonasa / Ley 18.933 Isapre)
// ---------------------------------------------------------------------------

/** Mínimo legal — en Isapre puede pactarse un plan con % mayor. */
export const TASA_SALUD_LEGAL = 0.07;

// ---------------------------------------------------------------------------
// Seguro de Cesantía (Ley 19.728)
// ---------------------------------------------------------------------------

export const TASA_CESANTIA_TRABAJADOR_INDEFINIDO = 0.006;
export const TASA_CESANTIA_EMPLEADOR_INDEFINIDO = 0.024;
/** Contrato a plazo fijo / por obra o faena: el trabajador NO cotiza. */
export const TASA_CESANTIA_TRABAJADOR_PLAZO_FIJO = 0;
export const TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO = 0.03;

export type TipoContratoCesantia =
  | "indefinido"
  | "plazo_fijo"
  | "por_faena"
  | "subcontrato";

/** Tasa de cesantía del trabajador según tipo de contrato (Trabajador.tipoContrato). */
export function getTasaCesantiaTrabajador(tipo: TipoContratoCesantia): number {
  return tipo === "indefinido"
    ? TASA_CESANTIA_TRABAJADOR_INDEFINIDO
    : TASA_CESANTIA_TRABAJADOR_PLAZO_FIJO;
}

/** Tasa de cesantía del empleador según tipo de contrato. */
export function getTasaCesantiaEmpleador(tipo: TipoContratoCesantia): number {
  return tipo === "indefinido"
    ? TASA_CESANTIA_EMPLEADOR_INDEFINIDO
    : TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO;
}

// ---------------------------------------------------------------------------
// Mutual (Ley 16.744) y SIS (DL 3.500) — ambos de cargo del EMPLEADOR
// ---------------------------------------------------------------------------

/**
 * Tasa básica de cotización Ley 16.744, vigente 2026 (DS 110). Las mutuales
 * (ACHS/IST/ISL) además cobran una tasa adicional diferenciada (0%–3,4%,
 * DS 67) según siniestralidad — típicamente relevante y significativa en
 * construcción. Esa tasa adicional NO está incluida aquí porque es
 * específica de cada empresa/mutual y se conoce solo tras la evaluación
 * bienal — no hay un valor "vigente" único que aplique a todas.
 */
export const TASA_MUTUAL_BASICA = 0.0093;

/** Seguro de Invalidez y Sobrevivencia (DL 3.500), 100% de cargo del empleador. */
export const TASA_SIS_EMPLEADOR = 0.0162;

// ---------------------------------------------------------------------------
// Ingreso Mínimo Mensual y Gratificación Legal (Art. 50 Código del Trabajo)
// ---------------------------------------------------------------------------

/** Vigente desde el 01-05-2026 (Ley 21.751), trabajadores 18–65 años. */
export const IMM_VIGENTE = 553_553;

/** Tope de la gratificación legal: 4,75 Ingresos Mínimos Mensuales al año. */
export const GRATIFICACION_TOPE_IMM_MULTIPLICADOR = 4.75;

/**
 * Gratificación legal (Art. 50 CT): 25% de lo devengado por remuneraciones
 * mensuales (haberes imponibles), con tope de 4,75 IMM repartidos en 12
 * meses. Este es el método legal supletorio — si la empresa optó por
 * repartir utilidades (Art. 47), esta función no aplica.
 */
export function calcularGratificacionLegal(
  totalHaberesImponibles: number,
  immMensual: number = IMM_VIGENTE,
): number {
  if (totalHaberesImponibles <= 0) return 0;
  const veinticincoPorciento = totalHaberesImponibles * 0.25;
  const tope = (immMensual * GRATIFICACION_TOPE_IMM_MULTIPLICADOR) / 12;
  return Math.round(Math.min(veinticincoPorciento, tope));
}
