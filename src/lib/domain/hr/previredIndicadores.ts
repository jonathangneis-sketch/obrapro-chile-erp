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
 * âš ï¸ VIGENCIA: valores verificados el 2026-10-22 contra fuentes oficiales.
 * La tasa de comisión de cada AFP la publica Previred MENSUALMENTE — no es
 * una constante normativa fija como el 10% obligatorio (DL 3.500). El tope
 * imponible y el IMM se reajustan por ley (anual/semestral). Estos valores
 * DEBEN revisarse periódicamente contra el boletín de indicadores
 * previsionales de Previred antes de procesar remuneraciones reales; este
 * módulo no sustituye la validación de un contador o asesor previsional.
 *
 * Fuentes (consultadas 2026-10-22):
 *  - Tope imponible 2026: https://www.spensiones.cl/portal/institucional/594/w3-article-16921.html
 *  - Tasas AFP, SIS, topes y cesantia: https://www.previred.com/indicadores-previsionales/
 *    (boletin de octubre 2026, para cotizaciones a pagar en noviembre 2026)
 *  - IMM vigente: https://www.dt.gob.cl/portal/1628/w3-article-60141.html
 *  - UTM 2026: https://www.sii.cl/valores_y_fechas/utm/utm2026.htm
 *  - Tramos del impuesto unico: https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2026.htm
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
 * Tasas totales (10% + comisión), columna «Cargo del Trabajador» de
 * https://www.previred.com/indicadores-previsionales/ — reconfirmadas el
 * 2026-11-25 para cotizaciones a pagar en diciembre 2026 (remuneraciones
 * noviembre 2026): las siete coinciden con las de esta tabla. Reconfirmar
 * mensualmente — la comisión de cada AFP puede cambiar.
 *
 * Reconfirmadas de nuevo el 2026-12-30 para cotizaciones a pagar en enero
 * 2027 (remuneraciones diciembre 2026): las siete siguen iguales.
 */
// ── Códigos Previred CORREGIDOS (auditoría 2026-08-21) ─────────────────────
// Se verificaron contra el layout oficial de Previred, "Formato Largo
// Variable por Separador" (Tabla N°10 — Códigos de AFP, columna 26). Los
// códigos que traía esta tabla NO coincidían con la tabla oficial en 4 de 7
// AFP (solo modelo/planvital/provida coincidían por casualidad). Un código
// de AFP errado hace que Previred RECHACE la planilla previsional completa
// de todos los trabajadores del mes — ver previredCodigosAFP.test.ts.
export const TASAS_AFP_VIGENTES: TasaAFP[] = [
  { clave: "capital", nombre: "Capital", tasaTotal: 0.1144, codigo: "33" },
  { clave: "cuprum", nombre: "Cuprum", tasaTotal: 0.1144, codigo: "03" },
  { clave: "habitat", nombre: "Habitat", tasaTotal: 0.1127, codigo: "05" },
  { clave: "modelo", nombre: "Modelo", tasaTotal: 0.1058, codigo: "34" },
  { clave: "planvital", nombre: "PlanVital", tasaTotal: 0.1116, codigo: "29" },
  { clave: "provida", nombre: "Provida", tasaTotal: 0.1145, codigo: "08" },
  { clave: "uno", nombre: "Uno", tasaTotal: 0.1046, codigo: "35" },
];

/**
 * Busca la tasa AFP por nombre (case-insensitive, tolera acentos/espacios
 * básicos). Retorna `null` si no coincide con ninguna AFP conocida — el
 * llamador NUNCA debe adivinar una tasa por defecto en silencio: un
 * descuento previsional mal calculado es un problema legal, no cosmético.
 */
export function getTasaAFP(
  nombreAFP: string | undefined | null,
): TasaAFP | null {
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

/** Topes imponibles (en UF) que rigen un período. */
export interface TopesPrevisionales {
  topeImponibleUF: number;
  topeCesantiaUF: number;
}

/**
 * Topes por período de remuneración. La Superintendencia de Pensiones publica
 * cada enero un tope PROVISORIO (rige las remuneraciones de enero) y en febrero
 * el DEFINITIVO (rige desde las de febrero). Fuentes, consultadas 2026-12-30:
 *  - Enero 2026, 89,9 y 135,1 UF (comunicado del 9-ene-2026, "carácter provisional"):
 *    https://www.spensiones.cl/portal/institucional/594/w3-article-16885.html
 *  - Desde febrero 2026, 90,0 y 135,2 UF (comunicado del 10-feb-2026):
 *    https://www.spensiones.cl/portal/institucional/594/w3-article-16921.html
 * 2027: a la fecha NO está publicado. Al publicarse, agregar la fila
 * `{ desdePeriodo: "2027-01", ... }` y en febrero la definitiva: eso apaga el
 * aviso `topes_pendientes` solo.
 */
export const TOPES_POR_PERIODO: readonly ({ desdePeriodo: string } & TopesPrevisionales)[] = [
  { desdePeriodo: "2026-01", topeImponibleUF: 89.9, topeCesantiaUF: 135.1 },
  {
    desdePeriodo: "2026-02",
    topeImponibleUF: TOPE_IMPONIBLE_UF,
    topeCesantiaUF: TOPE_IMPONIBLE_CESANTIA_UF,
  },
];

/** Primer período cuyos topes nuevos aún no se publican (Superintendencia de Pensiones, enero de cada año). */
export const TOPES_PENDIENTES_DESDE = "2027-01";

/** Fila de `TOPES_POR_PERIODO` que rige un período; `null` si es anterior a la primera (no verificado). */
export function filaTopesDelPeriodo(
  periodo: string,
): ({ desdePeriodo: string } & TopesPrevisionales) | null {
  const filas = TOPES_POR_PERIODO.filter((t) => periodo >= t.desdePeriodo);
  return filas.length === 0
    ? null
    : filas.reduce((a, b) => (b.desdePeriodo > a.desdePeriodo ? b : a));
}

/** true si el período ya tiene topes nuevos por ley y el código todavía usa los del año anterior. */
export function topesPendientesDePublicar(periodo: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(periodo) || periodo < TOPES_PENDIENTES_DESDE) return false;
  const fila = filaTopesDelPeriodo(periodo);
  return !fila || fila.desdePeriodo < TOPES_PENDIENTES_DESDE;
}

/**
 * ÚNICA fuente de topes para liquidación, archivo Previred, resumen
 * previsional, pantalla previred-mutual y costo empleador. Recibe los
 * parámetros "vivos" del período (`parametrosParaLiquidacion`, versión por
 * vigencia) y cae a la tabla del código (la fila del `periodo`; sin período,
 * los topes vigentes) solo si no hay versión.
 */
export function resolverTopesPrevisionales(
  vivos?: Partial<TopesPrevisionales> | null,
  periodo?: string,
): TopesPrevisionales {
  const fila = periodo ? filaTopesDelPeriodo(periodo) : null;
  return {
    topeImponibleUF: vivos?.topeImponibleUF ?? fila?.topeImponibleUF ?? TOPE_IMPONIBLE_UF,
    topeCesantiaUF: vivos?.topeCesantiaUF ?? fila?.topeCesantiaUF ?? TOPE_IMPONIBLE_CESANTIA_UF,
  };
}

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
/**
 * Indefinido con 11 años o más de relación laboral (Ley 19.728 arts. 5 y 9):
 * el trabajador deja de cotizar y el empleador sigue solo con el 0,8 % al
 * Fondo de Cesantía Solidario. Previred (rem. noviembre 2026, consultado
 * 2026-12-11): "Indefinido de 11 años o más: empleador 0,8 %, trabajador no
 * cotiza" — https://www.previred.com/indicadores-previsionales/ ; texto de la
 * ley (act. junio 2026): https://www.spensiones.cl/portal/institucional/594/articles-3847_recurso_1.pdf
 * La antigüedad y el criterio de conteo viven en `antiguedadServicio.ts`.
 */
export const TASA_CESANTIA_TRABAJADOR_ONCE_ANIOS = 0;
export const TASA_CESANTIA_EMPLEADOR_ONCE_ANIOS = 0.008;

export type TipoContratoCesantia =
  "indefinido" | "plazo_fijo" | "por_faena" | "subcontrato";

/** Opciones de la tasa de cesantía. */
export interface OpcionesTasaCesantia {
  /**
   * true si el trabajador tiene 11 años o más de relación laboral al período
   * (ver `evaluarCesantiaOnceAnios`). Solo cambia la tasa del contrato
   * indefinido: Previred no publica una regla de 11 años para plazo fijo.
   */
  cumpleOnceAnios?: boolean;
}

/** Tasa de cesantía del trabajador según tipo de contrato (Trabajador.tipoContrato). */
export function getTasaCesantiaTrabajador(
  tipo: TipoContratoCesantia,
  opciones?: OpcionesTasaCesantia,
): number {
  if (tipo !== "indefinido") return TASA_CESANTIA_TRABAJADOR_PLAZO_FIJO;
  return opciones?.cumpleOnceAnios
    ? TASA_CESANTIA_TRABAJADOR_ONCE_ANIOS
    : TASA_CESANTIA_TRABAJADOR_INDEFINIDO;
}

/** Tasa de cesantía del empleador según tipo de contrato. */
export function getTasaCesantiaEmpleador(
  tipo: TipoContratoCesantia,
  opciones?: OpcionesTasaCesantia,
): number {
  if (tipo !== "indefinido") return TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO;
  return opciones?.cumpleOnceAnios
    ? TASA_CESANTIA_EMPLEADOR_ONCE_ANIOS
    : TASA_CESANTIA_EMPLEADOR_INDEFINIDO;
}

// ---------------------------------------------------------------------------
// Mutual (Ley 16.744) y SIS (DL 3.500) — ambos de cargo del EMPLEADOR
// ---------------------------------------------------------------------------

/**
 * Tasa básica de cotización Ley 16.744, vigente 2026 (DS 110). Las mutuales
 * (ACHS/IST/ISL) además cobran una tasa adicional (0%–3,4 % por actividad,
 * DS 110; 0%–6,8 % diferenciada, DS 67) según siniestralidad — típicamente relevante y significativa en
 * construcción. Esa tasa adicional NO está incluida aquí porque es
 * específica de cada empresa/mutual y se conoce solo tras la evaluación
 * bienal — no hay un valor "vigente" único que aplique a todas.
 */
export const TASA_MUTUAL_BASICA = 0.0093;

/**
 * Seguro de Invalidez y Sobrevivencia (DL 3.500), 100% de cargo del empleador.
 *
 * Tasa por PERÍODO de remuneración:
 *  - 1,79 % desde las remuneraciones de noviembre de 2026. Previred, indicadores
 *    previsionales (rem. noviembre 2026, pagos de diciembre), consultado
 *    2026-12-11: "Seguro de Invalidez y Sobrevivencia (SIS) 1,79 %"
 *    https://www.previred.com/indicadores-previsionales/ . La Superintendencia
 *    de Pensiones (ficha del SIS, w3-propertyvalue-9917) lo publica "desde
 *    noviembre de 2026" según la auditoría del 2026-12-11; esa página no cargó
 *    al reconfirmarla, por eso la fecha exacta de inicio se apoya en Previred.
 *  - 1,78 % hasta las remuneraciones de octubre de 2026 (boletín Previred de
 *    octubre 2026, verificado 2026-10-22 en este repositorio; NO se reabrió el
 *    2026-12-11).
 *  - Antes de 2026-10 el historial NO está verificado: se aplica 1,78 % y
 *    `periodoSisSinVerificar()` lo declara.
 *
 * Desde agosto de 2026 el SIS es parte del 2,5 % de "seguro social" de la
 * reforma (Ley 21.735): el 3,5 % del empleador YA lo incluye y no se suma
 * aparte (ver `sisIncluidoEnReforma`).
 */
export interface TramoSIS {
  desdePeriodo: string;
  tasa: number;
}

export const TASAS_SIS_POR_PERIODO: readonly TramoSIS[] = [
  { desdePeriodo: "2026-11", tasa: 0.0179 },
  { desdePeriodo: "2026-10", tasa: 0.0178 },
];

/** Último período con tasa SIS verificada hacia atrás: antes de éste el historial no está comprobado. */
export const SIS_HISTORIAL_VERIFICADO_DESDE = "2026-10";

/**
 * Último período con la tasa SIS CONFIRMADA por Previred: su banner dice "Nuevas
 * tasas para SIS y Seguro Social Previsional, períodos de remuneraciones
 * noviembre 2026 a enero 2027" (previred.com/indicadores-previsionales, revisión
 * independiente 2026-12-11). Desde febrero 2027 se sigue aplicando 1,79 % pero
 * `periodoSisPosteriorAVerificado` lo declara: actualizar `TASAS_SIS_POR_PERIODO`
 * cuando Previred publique la tasa de febrero y mover esta constante.
 */
export const SIS_VERIFICADO_HASTA = "2027-01";

/** Tasa SIS vigente hoy (rem. noviembre 2026 en adelante). Para un período concreto usar `getTasaSIS(periodo)`. */
export const TASA_SIS_EMPLEADOR = 0.0179;

/** Tasa SIS que rige las remuneraciones de un período "YYYY-MM". Sin período: la vigente. */
export function getTasaSIS(periodo?: string): number {
  if (!periodo || !/^\d{4}-\d{2}$/.test(periodo)) return TASA_SIS_EMPLEADOR;
  const tramo = TASAS_SIS_POR_PERIODO.find((t) => periodo >= t.desdePeriodo);
  return tramo ? tramo.tasa : TASAS_SIS_POR_PERIODO[TASAS_SIS_POR_PERIODO.length - 1].tasa;
}

/** true si la tasa SIS de ese período es anterior a lo que se verificó (aviso, no bloqueo). */
export function periodoSisSinVerificar(periodo: string): boolean {
  return periodo < SIS_HISTORIAL_VERIFICADO_DESDE;
}

/** true si el período es posterior al último con tasa SIS confirmada (se usa la última conocida, con aviso). */
export function periodoSisPosteriorAVerificado(periodo: string): boolean {
  return /^\d{4}-\d{2}$/.test(periodo) && periodo > SIS_VERIFICADO_HASTA;
}

// ---------------------------------------------------------------------------
// Reforma previsional (Ley 21.735) — cotización adicional de cargo del EMPLEADOR
// ---------------------------------------------------------------------------

/**
 * Cotización creada por la Ley 21.735, 100 % de cargo del empleador: 1 % desde
 * las remuneraciones de agosto de 2025, 3,5 % desde agosto de 2026 y escalones
 * anuales cada agosto hasta 8,5 % (agosto de 2033). Ver el calendario completo
 * y sus fuentes en `REFORMA_TASAS_POR_PERIODO`.
 *
 * Historia: el 2026-09-20 se agregó el tramo de 3,5 % (hasta esa fecha el
 * sistema no consideraba la cotización); el 2026-12-11 se completaron el tramo
 * de 1 % (ago-2025 a jul-2026) y los escalones de 2027 a 2033.
 */
export interface TramoReformaPrevisional {
  /** Primer periodo de remuneraciones ("YYYY-MM") en que rige este tramo. */
  desdePeriodo: string;
  /** A la cuenta de capitalización individual del trabajador. */
  capitalizacionIndividual: number;
  /** Aporte de Rentabilidad Protegida (CRP). */
  rentabilidadProtegida: number;
  /** Seguro Social Previsional (SSP). */
  seguroSocial: number;
}

/**
 * Calendario COMPLETO de la cotización adicional del empleador (Ley 21.735),
 * del más nuevo al más antiguo. Cada escalón rige desde las remuneraciones de
 * AGOSTO de cada año. Porcentajes sobre la remuneración imponible, 100 % de
 * cargo del empleador:
 *
 *   rem. de      total   cuenta individual  rent. protegida  seguro social*
 *   ago-2025     1,0 %        0,1 %             0,9 %            —
 *   ago-2026     3,5 %        0,1 %             0,9 %           2,5 %
 *   ago-2027     4,25 %       0,25 %            1,5 %           2,5 %
 *   ago-2028     5,0 %        1,0 %             1,5 %           2,5 %
 *   ago-2029     5,7 %        1,7 %             1,5 %           2,5 %
 *   ago-2030     6,4 %        2,4 %             1,5 %           2,5 %
 *   ago-2031     7,1 %        3,1 %             1,5 %           2,5 %
 *   ago-2032     7,8 %        3,8 %             1,5 %           2,5 %
 *   ago-2033     8,5 %        4,5 %             1,5 %           2,5 %
 *   (*) seguro social = expectativa de vida + SIS. El SIS YA ESTÁ incluido en
 *       el 3,5 % (y siguientes): no se suma aparte desde agosto de 2026.
 *
 * Fuentes (consultadas 2026-12-11), los TOTALES y la cuenta individual
 * coinciden en las dos:
 *  - Subsecretaría de Previsión Social, "Nueva cotización del empleador":
 *    https://previsionsocial.gob.cl/wp-content/uploads/2025/08/REFORMA-DE-PENSIONES_NUEVA-COTIZACION-EMPLEADOR.pdf
 *  - Superintendencia de Pensiones, "Cotización de cargo del empleador":
 *    https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-10906.html
 *    (confirma 1 % ago-2025–jul-2026 con 0,1 % cuenta individual + 0,9 % FAPP,
 *    y 3,5 % desde ago-2026 con SIS incluido; el cuadro de años siguientes no
 *    se extrajo de esta página, sí de la de Previsión Social).
 *
 * ⚠ NO VERIFICADO: el desglose interno de rentabilidad protegida vs seguro
 * social para 2027+ difiere entre la tabla (SS 4,0 % incluyendo RP 1,5 %) y
 * los porcentajes que publica Previred hoy (RP 0,90 %, EV 0,71 %, SIS 1,79 %).
 * Aquí se usa la partición 2027+ = cuenta individual + RP 1,5 % + SS 2,5 %,
 * que suma exactamente el total oficial; el reparto entre RP y SS solo afecta
 * el desglose, no el monto. Los tramos desde ago-2029 podrían cambiar si no se
 * cumple una condición fiscal (fuente secundaria, NO verificada): ver
 * `REFORMA_CALENDARIO_PODRIA_CAMBIAR_DESDE`.
 */
export const REFORMA_TASAS_POR_PERIODO: TramoReformaPrevisional[] = [
  { desdePeriodo: "2033-08", capitalizacionIndividual: 0.045, rentabilidadProtegida: 0.015, seguroSocial: 0.025 },
  { desdePeriodo: "2032-08", capitalizacionIndividual: 0.038, rentabilidadProtegida: 0.015, seguroSocial: 0.025 },
  { desdePeriodo: "2031-08", capitalizacionIndividual: 0.031, rentabilidadProtegida: 0.015, seguroSocial: 0.025 },
  { desdePeriodo: "2030-08", capitalizacionIndividual: 0.024, rentabilidadProtegida: 0.015, seguroSocial: 0.025 },
  { desdePeriodo: "2029-08", capitalizacionIndividual: 0.017, rentabilidadProtegida: 0.015, seguroSocial: 0.025 },
  { desdePeriodo: "2028-08", capitalizacionIndividual: 0.01, rentabilidadProtegida: 0.015, seguroSocial: 0.025 },
  { desdePeriodo: "2027-08", capitalizacionIndividual: 0.0025, rentabilidadProtegida: 0.015, seguroSocial: 0.025 },
  {
    desdePeriodo: "2026-08",
    capitalizacionIndividual: 0.001,
    rentabilidadProtegida: 0.009,
    seguroSocial: 0.025,
  },
  // Ago-2025 a jul-2026: 1 % (0,1 % cuenta individual + 0,9 % FAPP). El SIS
  // se pagaba APARTE (aún no existía el seguro social).
  {
    desdePeriodo: "2025-08",
    capitalizacionIndividual: 0.001,
    rentabilidadProtegida: 0.009,
    seguroSocial: 0,
  },
];

/**
 * Último período para el que el calendario de arriba se considera verificado.
 * Más allá, las tasas siguen aplicándose pero `periodoPosteriorAUltimaTasaVerificada()`
 * devuelve true para que la UI avise. Se fija en jul-2029 porque desde ago-2029
 * hay una posible ruta más lenta (condición fiscal) solo documentada en una
 * fuente secundaria.
 */
export const REFORMA_VERIFICADA_HASTA_PERIODO = "2029-07";

/** Desde este período el calendario oficial podría cambiar (fuente secundaria, NO verificada). */
export const REFORMA_CALENDARIO_PODRIA_CAMBIAR_DESDE = "2029-08";

/**
 * true si en ese período el 3,5 % (o más) de la reforma incluye el SIS, es
 * decir, el SIS NO se paga aparte. Hasta jul-2026 el SIS iba aparte.
 */
export function sisIncluidoEnReforma(periodo?: string): boolean {
  const tramo = getTramoReformaPrevisional(periodo ?? periodoActualYYYYMM());
  return !!tramo && tramo.seguroSocial > 0;
}

export interface AporteReformaPrevisional {
  capitalizacionIndividual: number;
  rentabilidadProtegida: number;
  seguroSocial: number;
  /** Suma de los tres componentes, en pesos. */
  total: number;
  /** Tasa total aplicada (decimal). 0 si el periodo es anterior a la vigencia. */
  tasaTotal: number;
}

/**
 * Periodo "YYYY-MM" del mes en curso en HORA DE CHILE (America/Santiago). Con
 * la hora del servidor (UTC) el 31-dic a las 21:00 en Chile ya figuraba como
 * 1-ene y la liquidación tomaba el período siguiente.
 */
export function periodoActualYYYYMM(hoy: Date = new Date()): string {
  try {
    const partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Santiago",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(hoy);
    const anio = partes.find((p) => p.type === "year")?.value;
    const mes = partes.find((p) => p.type === "month")?.value;
    if (anio && mes) return `${anio}-${mes}`;
  } catch {
    // Entorno sin datos de zona horaria: cae a la hora local.
  }
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  return `${hoy.getFullYear()}-${mes}`;
}

/** Tramo aplicable a un periodo "YYYY-MM", o null si es anterior a la vigencia. */
export function getTramoReformaPrevisional(
  periodo: string,
): TramoReformaPrevisional | null {
  // Un período mal formado ("2026-8") compararía como texto y activaría la
  // reforma por error: sin formato "YYYY-MM" no se aplica ningún tramo.
  if (!/^\d{4}-\d{2}$/.test(periodo)) return null;
  const aplicables = REFORMA_TASAS_POR_PERIODO.filter(
    (t) => periodo >= t.desdePeriodo,
  );
  if (aplicables.length === 0) return null;
  // El tramo con la fecha de inicio más alta entre los ya vigentes.
  return aplicables.reduce((a, b) => (b.desdePeriodo > a.desdePeriodo ? b : a));
}

/** true si el periodo va más allá de lo verificado — la tasa podría estar vencida. */
export function periodoPosteriorAUltimaTasaVerificada(
  periodo: string,
): boolean {
  return periodo > REFORMA_VERIFICADA_HASTA_PERIODO;
}

/**
 * Aporte previsional del empleador (Ley 21.735) sobre la base imponible YA
 * topada (mismo tope de 90 UF que AFP y salud). Devuelve el desglose porque
 * los tres componentes van a destinos distintos y Previred los declara por
 * separado.
 */
export function calcularAporteReformaEmpleador(
  baseImponibleTopeada: number,
  periodo: string = periodoActualYYYYMM(),
): AporteReformaPrevisional {
  const base = Math.max(0, baseImponibleTopeada || 0);
  const tramo = getTramoReformaPrevisional(periodo);
  if (!tramo || base <= 0) {
    return {
      capitalizacionIndividual: 0,
      rentabilidadProtegida: 0,
      seguroSocial: 0,
      total: 0,
      tasaTotal: tramo
        ? tramo.capitalizacionIndividual +
          tramo.rentabilidadProtegida +
          tramo.seguroSocial
        : 0,
    };
  }
  const capitalizacionIndividual = Math.round(
    base * tramo.capitalizacionIndividual,
  );
  const rentabilidadProtegida = Math.round(base * tramo.rentabilidadProtegida);
  const seguroSocial = Math.round(base * tramo.seguroSocial);
  return {
    capitalizacionIndividual,
    rentabilidadProtegida,
    seguroSocial,
    total: capitalizacionIndividual + rentabilidadProtegida + seguroSocial,
    tasaTotal:
      tramo.capitalizacionIndividual +
      tramo.rentabilidadProtegida +
      tramo.seguroSocial,
  };
}

// ---------------------------------------------------------------------------
// Ingreso Mínimo Mensual y Gratificación Legal (Art. 50 Código del Trabajo)
// ---------------------------------------------------------------------------

/**
 * Vigente desde el 01-05-2026, trabajadores de 18 a 65 años.
 *
 * Corregido 2026-09-20: la cita legal decía "Ley 21.751", que es la ley
 * ANTERIOR (fijó $529.000 en mayo 2025 y $539.000 en enero 2026). El monto
 * de $553.553 lo fija la Ley 21.830 (D.O. 22-06-2026). El número estaba
 * bien; la referencia normativa no.
 * Fuente: https://www.dt.gob.cl/portal/1628/w3-article-60141.html
 */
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

// ---------------------------------------------------------------------------
// Impuesto Único de Segunda Categoría (Art. 42 y 43 LIR). Tramos en UTM: los
// mismos en las tablas del SII de diciembre 2026 y enero 2027 (consulta 2026-12-30)
// ---------------------------------------------------------------------------

/**
 * FALLBACK de último recurso — solo se usa si `indicadoresEconomicosService`
 * no tiene ningún valor histórico disponible (p. ej. antes de la primera
 * corrida del cron `/api/cron/indicadores-chile`). En operación normal el
 * llamador SIEMPRE debe pasar `valorUtm` explícito (ver
 * src/lib/services/indicadoresEconomicosService.ts) — este número queda
 * congelado en el tiempo y NO se actualiza solo.
 *
 * Actualizado 2026-09-20: estaba en 66.000, un valor ya vencido (~8% bajo
 * el real). UTM de septiembre 2026 = $71.721 (SII). Si el cron de
 * indicadores falla, este fallback ahora al menos queda cerca del valor
 * vigente en vez de subestimar el impuesto de todos.
 *
 * ⚠ CORREGIDO 2026-09-16 — auditoría descubrió que ningún llamador real
 * pasaba nunca `valorUtm`, así que TODA liquidación emitida por el sistema
 * usaba este valor fijo para el impuesto único, sin que nadie lo supiera.
 */
/**
 * UTM de diciembre 2026 = $72.802 (SII, tabla UTM-UTA 2026, consulta
 * 2026-12-02). Es el último valor "de siempre" que el código tenía como
 * respaldo congelado. Desde 2026-12-11 el respaldo se elige POR PERÍODO con
 * `resolverUTMRespaldo(periodo)` (tabla `UTM_POR_PERIODO` más abajo), así que
 * el 1-ene-2027 el respaldo sube solo a $73.239 sin tocar el código.
 */
export const UTM_VIGENTE = 72_802;

/**
 * UTM publicada por el SII, por mes. Solo valores OFICIALES ya publicados:
 *  - 2026 completo — https://www.sii.cl/valores_y_fechas/utm/utm2026.htm (consulta 2026-12-30)
 *  - 2027-01: $73.239 (UTA $878.868) — https://www.sii.cl/valores_y_fechas/utm/utm2027.htm
 *    (consulta 2026-12-30; el resto de 2027 está en blanco).
 * Agregar cada mes nuevo AQUÍ cuando el SII lo publique. Un período sin fila
 * propia devuelve el último valor conocido con `exacto: false` — nunca en
 * silencio: el motor lo avisa.
 */
export const UTM_POR_PERIODO: readonly { desdePeriodo: string; valor: number }[] = [
  { desdePeriodo: "2026-01", valor: 69_751 },
  { desdePeriodo: "2026-02", valor: 69_611 },
  { desdePeriodo: "2026-03", valor: 69_889 },
  { desdePeriodo: "2026-04", valor: 69_889 },
  { desdePeriodo: "2026-05", valor: 70_588 },
  { desdePeriodo: "2026-06", valor: 71_506 },
  { desdePeriodo: "2026-07", valor: 71_649 },
  { desdePeriodo: "2026-08", valor: 71_649 },
  { desdePeriodo: "2026-09", valor: 71_721 },
  { desdePeriodo: "2026-10", valor: 72_151 },
  { desdePeriodo: "2026-11", valor: 72_440 },
  { desdePeriodo: "2026-12", valor: 72_802 },
  { desdePeriodo: "2027-01", valor: 73_239 },
];

export interface UTMRespaldoResuelta {
  valor: number;
  /** true si el período tiene fila propia en `UTM_POR_PERIODO`; false si se arrastró el último valor conocido. */
  exacto: boolean;
  /** Período de la fila usada. */
  periodoFuente: string;
}

/**
 * UTM de respaldo que corresponde a un período "YYYY-MM" (el que usa el SII
 * para el impuesto único de las remuneraciones de ese mes). Sin período
 * válido: la del mes en curso en hora de Chile.
 */
export function resolverUTMRespaldo(periodo?: string): UTMRespaldoResuelta {
  const p = periodo && /^\d{4}-\d{2}$/.test(periodo) ? periodo : periodoActualYYYYMM();
  const filas = [...UTM_POR_PERIODO].sort((a, b) => (a.desdePeriodo < b.desdePeriodo ? 1 : -1));
  const fila = filas.find((f) => p >= f.desdePeriodo);
  if (fila) return { valor: fila.valor, exacto: fila.desdePeriodo === p, periodoFuente: fila.desdePeriodo };
  const primera = filas[filas.length - 1];
  return { valor: primera.valor, exacto: false, periodoFuente: primera.desdePeriodo };
}

/**
 * Calcula el Impuesto Único de Segunda Categoría.
 * La base tributable es: Total Imponible - Descuentos Previsionales (AFP, Salud, Cesantía).
 * Los tramos están definidos en UTM mensuales (Art 43 LIR).
 */
export function calcularImpuestoUnico(
  baseTributable: number,
  valorUtm: number = UTM_VIGENTE,
): number {
  if (baseTributable <= 0) return 0;

  // Tramos expresados en UTM según el SII (verificados contra tabla oficial
  // vigente — auditoría 2026-09-16: el tramo superior estaba mal, con el
  // corte en 150 UTM y rebaja 30,82 en vez de 310 UTM / 38,82. Los dos
  // valores están acoplados: si se corrige uno sin el otro, el impuesto
  // queda discontinuo en el punto de corte real).
  const tramosUtm = [
    { hasta: 13.5, factor: 0.0, rebajaUtm: 0.0 },
    { hasta: 30.0, factor: 0.04, rebajaUtm: 0.54 },
    { hasta: 50.0, factor: 0.08, rebajaUtm: 1.74 },
    { hasta: 70.0, factor: 0.135, rebajaUtm: 4.49 },
    { hasta: 90.0, factor: 0.23, rebajaUtm: 11.14 },
    { hasta: 120.0, factor: 0.304, rebajaUtm: 17.8 },
    { hasta: 310.0, factor: 0.35, rebajaUtm: 23.32 },
    { hasta: Infinity, factor: 0.4, rebajaUtm: 38.82 },
  ];

  const rentaUtm = baseTributable / valorUtm;
  const tramo = tramosUtm.find((t) => rentaUtm <= t.hasta);
  if (!tramo || tramo.factor === 0) return 0;

  const impuestoClp =
    baseTributable * tramo.factor - tramo.rebajaUtm * valorUtm;
  return Math.max(0, Math.round(impuestoClp));
}

// ---------------------------------------------------------------------------
// Mutual (Ley 16.744) — tasa adicional diferenciada (DS 67) y ART construcción
// ---------------------------------------------------------------------------

/**
 * Tasa adicional REFERENCIAL para el rubro construcción — auditoría 2026-08-21.
 *
 * IMPORTANTE: esto NO es un valor legal fijo ni universal. El DS 67 (Min.
 * del Trabajo) fija la tasa adicional de CADA empresa según su propia tasa
 * de siniestralidad efectiva (accidentabilidad + invalidez + muerte de los
 * últimos periodos), evaluada por la mutualidad a la que está afiliada
 * (ACHS/IST/ISL). Dos empresas del mismo rubro construcción pueden tener
 * tasas adicionales muy distintas entre sí.
 *
 * Este valor es solo un SUPUESTO de referencia (construcción es un rubro de
 * alto riesgo, históricamente con tasas adicionales significativas) para
 * usarlo como default editable en la UI — nunca como sustituto de la tasa
 * real que la mutualidad comunica a la empresa en su resolución de
 * afiliación/evaluación. Cada organización debe configurar su tasa real en
 * cuanto la conozca (parámetro `tasaAdicional` de `calcularTasaMutualTotal`).
 */
export const TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL = 0.017;

/**
 * Topes de las tasas adicionales de la Ley 16.744. ISL, "Cotizaciones"
 * (https://www.isl.gob.cl/cotizaciones/, última actualización 2-dic-2026,
 * consultada 2026-12-11): la cotización adicional por actividad (DS 110) "va
 * del 0% hasta el 3,4%" y la cotización adicional diferenciada (DS 67) "va del
 * 0% al 6,8% en tramos de 0,34%". Hasta 2026-12-11 el código llamaba "DS 67:
 * 0%–3,4%" al tope y recortaba cualquier tasa mayor, lo que subestimaba el
 * costo de una empresa con siniestralidad alta.
 */
export const TASA_MUTUAL_ADICIONAL_TOPE_DS110 = 0.034;
export const TASA_MUTUAL_ADICIONAL_TOPE_DS67 = 0.068;

/**
 * Tope de la tasa adicional TOTAL que se acepta (actividad + diferenciada =
 * 10,2 %). ⚠ VERIFICAR: la suma de ambos máximos es una derivación de las dos
 * frases del ISL, no una cifra que la fuente publique como máximo conjunto. La
 * tasa real de cada empresa viene en la resolución de su mutual: ante la duda,
 * se registra la de la resolución. Este tope solo evita errores de digitación
 * (p. ej. "17" en vez de "1,7").
 */
export const TASA_MUTUAL_ADICIONAL_TOPE =
  TASA_MUTUAL_ADICIONAL_TOPE_DS110 + TASA_MUTUAL_ADICIONAL_TOPE_DS67;

/** true mientras el tope conjunto (10,2 %) sea una derivación sin confirmar con la mutual. */
export const VERIFICAR_TASA_MUTUAL_ADICIONAL_TOPE_CONJUNTO = true;

/**
 * Tasa total de mutualidad (Ley 16.744) de cargo del EMPLEADOR: básica +
 * adicional diferenciada. `tasaAdicional` es la que cada empresa conoce por
 * su propia evaluación de siniestralidad (o el valor referencial de
 * construcción de arriba, mientras no se conozca la real) — a diferencia del
 * "+0,00%" que se asumía en silencio antes de este módulo, aquí la tasa
 * adicional es SIEMPRE un parámetro explícito, nunca un default oculto.
 */
export function calcularTasaMutualTotal(tasaAdicional: number = 0): number {
  const adicional = Math.min(
    Math.max(tasaAdicional, 0),
    TASA_MUTUAL_ADICIONAL_TOPE,
  );
  return TASA_MUTUAL_BASICA + adicional;
}

// ---------------------------------------------------------------------------
// Código Previred de Mutualidad (columna 96 del archivo 105) — auditoría 2026-08-21
// ---------------------------------------------------------------------------

/**
 * Código Previred de mutualidad (Tabla N°19, columna 96 del "Formato Largo
 * Variable por Separador"). `PreviredService.mapMutual` tenía su propia
 * tabla, nunca verificada, con códigos distintos a los oficiales (achs=01
 * coincidía; museg=03≠02, ist=02≠03, isl=04≠00 — la tabla oficial no numera
 * ISL como mutual: el código "00" significa "Sin Mutual, la empresa entrega
 * el aporte de Accidentes del Trabajo al ISL" directamente, no una
 * mutualidad más).
 */
export const CODIGOS_MUTUALIDAD_PREVIRED: Record<
  "achs" | "ist" | "museg" | "isl",
  string
> = {
  achs: "01",
  museg: "02",
  ist: "03",
  isl: "00",
};

/** Código Previred de mutualidad para el valor de `Trabajador.mutual`. */
export function getCodigoMutual(mutual: string | undefined | null): string {
  const clave = (mutual || "")
    .trim()
    .toLowerCase() as keyof typeof CODIGOS_MUTUALIDAD_PREVIRED;
  return CODIGOS_MUTUALIDAD_PREVIRED[clave] ?? "00";
}

// ---------------------------------------------------------------------------
// Código Previred de Institución de Salud (columna 75) — auditoría 2026-08-21
// ---------------------------------------------------------------------------

/**
 * Código Previred de institución de salud (Tabla N°16, columna 75). Se deja
 * como referencia documental, NO como función de mapeo activa:
 * `Trabajador.prevision` solo distingue `"isapre" | "fonasa"` (binario), sin
 * capturar CUÁL Isapre — el sistema no tiene ese dato hoy. Para Fonasa el
 * código es inequívoco (`CODIGO_FONASA_PREVIRED`); para Isapre,
 * `PreviredService` deja la columna en blanco y lo documenta como un gap de
 * captura de datos a completar a mano antes de cargar el archivo — mejor eso
 * que adivinar una Isapre que puede no ser la correcta.
 */
export const CODIGOS_ISAPRE_PREVIRED_REFERENCIA: Record<string, string> = {
  sin_isapre: "00",
  banmedica: "01",
  consalud: "02",
  vidatres: "03",
  colmena: "04",
  cruz_blanca: "05",
  fonasa: "07",
  nueva_masvida: "10",
  codelco: "11",
  banco_estado: "12",
  cruz_del_norte: "25",
};

/** Código Previred de Fonasa (columna 75) — el único código de institución de salud que el sistema puede fijar con certeza hoy. */
export const CODIGO_FONASA_PREVIRED = "07";

// ---------------------------------------------------------------------------
// Caja de Compensación de Asignación Familiar (CCAF) — Ley 18.833
// ---------------------------------------------------------------------------

/**
 * Reparto del 7% de salud de un trabajador Fonasa cuando su empleador está
 * afiliado a una Caja de Compensación: una parte se entera a la CCAF y el
 * resto a Fonasa. Sale de la cotización de SALUD DEL TRABAJADOR: no es un
 * costo adicional del empleador ni un descuento extra en la liquidación.
 * Sirve para repartir el 7% en Previred, no para el costo empresa. Si el
 * empleador NO está afiliado, el 7% completo va a Fonasa.
 *
 * ⚠ CORREGIDO 2026-10-22 — antes 0,6 % CCAF / 6,4 % Fonasa. Desde las
 * remuneraciones de febrero de 2026 el reparto es 4,2 % CCAF / 2,8 % Fonasa
 * (Ley de Presupuestos del Sector Público 2026, Decreto N°18 del
 * 23-ene-2026, art. 27 Ley 18.833). Fuente: Fonasa, «Nuevo cambio en la
 * distribución del 7% destinado a salud para empleadores adscritos a una
 * Caja de Compensación» (https://www.fonasa.gob.cl/empleadores/noticias/
 * nuevo-cambio-distribucion-7-por-ciento-salud-caja-de-compensacion/).
 * Lo fija la Ley de Presupuestos, así que puede cambiar cada año: vigilarlo
 * en el registro de vigencia (`reparto_salud_ccaf`).
 */
export const TASA_CCAF_DESDE_SALUD_FONASA = 0.042;

/** Parte del 7% de salud que se entera a Fonasa cuando el empleador está afiliado a CCAF (2,8 %). */
export const TASA_FONASA_CON_CCAF = 0.028;

/**
 * Costo de cargo del EMPLEADOR por estar afiliado a una CCAF.
 *
 * ⚠ CORREGIDO 2026-10-08 — antes valía 0,006 y se sumaba al costo empresa,
 * confundiéndolo con el 0,6% que la CCAF recibe desde el 7% de salud del
 * trabajador Fonasa (ver `TASA_CCAF_DESDE_SALUD_FONASA`). La afiliación no
 * tiene costo legal para el empleador (Ley 18.833): el costo empresa quedaba
 * sobrestimado en 0,6% del imponible. Se mantiene el parámetro por si una
 * empresa paga un convenio de prestaciones adicionales a su caja.
 */
export const TASA_CCAF_ADMINISTRACION_REFERENCIAL = 0;

/**
 * Costo de cargo del empleador por afiliación a Caja de Compensación, sobre
 * la base imponible del trabajador. Retorna 0 si la empresa no está
 * afiliada — nunca se asume afiliación por defecto en silencio.
 */
export function calcularCostoCCAF(
  baseImponible: number,
  afiliada: boolean,
  tasaAdministracion: number = TASA_CCAF_ADMINISTRACION_REFERENCIAL,
): number {
  if (!afiliada || baseImponible <= 0) return 0;
  return Math.round(baseImponible * Math.max(0, tasaAdministracion));
}

// ---------------------------------------------------------------------------
// Jornada ordinaria semanal — calendario legal Ley 21.561 ("Ley de 40 horas")
// ---------------------------------------------------------------------------

/**
 * Jornada ordinaria semanal máxima vigente en una fecha dada, según el
 * calendario de reducción gradual de la Ley 21.561:
 *   45h → hasta 25-abr-2024
 *   44h → 26-abr-2024 – 25-abr-2026
 *   42h → 26-abr-2026 – 25-abr-2028
 *   40h → desde 26-abr-2028 (meta final)
 *
 * Se resuelve por FECHA y no como constante fija: el límite semanal cambia
 * por calendario legal, no es una regla de negocio de la organización.
 */
export function resolverJornadaSemanalMaxima(fecha: Date | string): number {
  const f = typeof fecha === "string" ? new Date(fecha) : fecha;
  const t = f.getTime();
  if (Number.isNaN(t))
    throw new RangeError("La fecha de vigencia de jornada no es válida.");
  if (t < Date.UTC(2024, 3, 26)) return 45;
  if (t < Date.UTC(2026, 3, 26)) return 44;
  if (t < Date.UTC(2028, 3, 26)) return 42;
  return 40;
}
// ---------------------------------------------------------------------------
