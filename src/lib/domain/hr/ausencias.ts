/**
 * OBRAPRO CHILE — Licencias médicas y permisos legales (lógica pura, con tests).
 *
 * Qué resuelve:
 *  - Un solo catálogo de ausencias con su base legal y su efecto en la
 *    liquidación: la licencia médica la paga la entidad de salud (subsidio),
 *    los permisos legales los paga el empleador, el permiso sin goce se
 *    descuenta.
 *  - Cuántos días de cada tipo caen dentro de un mes y cuántos días quedan por
 *    remunerar. Antes la liquidación partía siempre de 30 días y la licencia
 *    solo se veía en la asistencia: el empleador pagaba días que paga la
 *    COMPIN, la Isapre o la mutual.
 *
 * Base legal (verificada el 13-10-2026):
 *  - Licencia médica: DFL 44/1978 y DS 3/1984. Los días de licencia no los
 *    paga el empleador; el subsidio lo paga la COMPIN o la CCAF (Fonasa), la
 *    Isapre, o la mutual si es accidente del trabajo o enfermedad
 *    profesional (Ley 16.744). En licencias de 10 días o menos el subsidio
 *    parte el 4.° día (carencia de 3 días), salvo las de la Ley 16.744.
 *  - Art. 66 CT (texto de la Ley 21.441): hijo 10 días corridos; cónyuge o
 *    conviviente civil 7 días corridos; hijo en gestación 7 días hábiles;
 *    padre, madre o hermano 4 días hábiles. Pagados.
 *  - Art. 195 inc. 2.° CT: 5 días pagados al padre por nacimiento, continuos
 *    desde el parto excluyendo el descanso semanal, o repartidos dentro del
 *    primer mes.
 *  - Art. 207 bis CT: 5 días hábiles continuos pagados por matrimonio o
 *    acuerdo de unión civil (Dictamen 5845/132).
 *
 * Los días legales son un mínimo: el empleador puede dar más. Por eso exceder
 * los días legales genera una advertencia y no un error.
 */

export type TipoAusencia =
  | "licencia_medica"
  | "permiso_fallecimiento_hijo"
  | "permiso_fallecimiento_conyuge"
  | "permiso_fallecimiento_gestacion"
  | "permiso_fallecimiento_padre_madre"
  | "permiso_fallecimiento_hermano"
  | "permiso_nacimiento"
  | "permiso_matrimonio"
  | "permiso_con_goce"
  | "permiso_sin_goce";

/** Cómo afecta la ausencia a lo que paga el empleador en el mes. */
export type EfectoAusencia = "subsidio" | "pagado" | "descuento";

export interface ReglaAusencia {
  etiqueta: string;
  baseLegal: string;
  efecto: EfectoAusencia;
  /** Días que da la ley (mínimo). Sin valor si no hay un número legal. */
  diasLegales?: number;
  computo?: "corridos" | "habiles";
}

export const REGLAS_AUSENCIA: Record<TipoAusencia, ReglaAusencia> = {
  licencia_medica: { etiqueta: "Licencia médica", baseLegal: "DFL 44/1978", efecto: "subsidio" },
  permiso_fallecimiento_hijo: { etiqueta: "Fallecimiento de hijo/a", baseLegal: "Art. 66 CT", efecto: "pagado", diasLegales: 10, computo: "corridos" },
  permiso_fallecimiento_conyuge: { etiqueta: "Fallecimiento de cónyuge o conviviente civil", baseLegal: "Art. 66 CT", efecto: "pagado", diasLegales: 7, computo: "corridos" },
  permiso_fallecimiento_gestacion: { etiqueta: "Fallecimiento de hijo en gestación", baseLegal: "Art. 66 CT", efecto: "pagado", diasLegales: 7, computo: "habiles" },
  permiso_fallecimiento_padre_madre: { etiqueta: "Fallecimiento de padre o madre", baseLegal: "Art. 66 CT", efecto: "pagado", diasLegales: 4, computo: "habiles" },
  permiso_fallecimiento_hermano: { etiqueta: "Fallecimiento de hermano/a", baseLegal: "Art. 66 CT", efecto: "pagado", diasLegales: 4, computo: "habiles" },
  permiso_nacimiento: { etiqueta: "Nacimiento de hijo/a (padre)", baseLegal: "Art. 195 inc. 2° CT", efecto: "pagado", diasLegales: 5, computo: "habiles" },
  permiso_matrimonio: { etiqueta: "Matrimonio o acuerdo de unión civil", baseLegal: "Art. 207 bis CT", efecto: "pagado", diasLegales: 5, computo: "habiles" },
  permiso_con_goce: { etiqueta: "Permiso con goce de sueldo", baseLegal: "Acuerdo de las partes", efecto: "pagado" },
  permiso_sin_goce: { etiqueta: "Permiso sin goce de sueldo", baseLegal: "Acuerdo de las partes", efecto: "descuento" },
};

export const TIPOS_AUSENCIA = Object.keys(REGLAS_AUSENCIA) as TipoAusencia[];

/** Tipos de licencia del formulario oficial (DS 3/1984). */
export const TIPOS_LICENCIA: Record<string, string> = {
  "1": "Enfermedad o accidente común",
  "2": "Prórroga de medicina preventiva",
  "3": "Pre y postnatal",
  "4": "Enfermedad grave del hijo menor de un año",
  "5": "Accidente del trabajo o de trayecto",
  "6": "Enfermedad profesional",
  "7": "Patología del embarazo",
};

/** Licencias que paga la mutual o el ISL (Ley 16.744), sin carencia. */
export const TIPOS_LICENCIA_LEY_16744 = ["5", "6"];

export interface AusenciaRRHH {
  id?: string;
  organizationId: string;
  trabajadorId: string;
  trabajadorNombre?: string;
  trabajadorRut?: string;
  tipo: TipoAusencia;
  /** YYYY-MM-DD, ambos inclusive. */
  fechaInicio: string;
  fechaFin: string;
  /** Días según el cómputo del tipo (corridos o hábiles), guardados al registrar. */
  dias: number;
  folioLicencia?: string;
  tipoLicencia?: string;
  observaciones?: string;
  estado: "registrada" | "anulada";
  creadoPor?: string;
}

// ── Fechas ────────────────────────────────────────────────────────────────

const DIA_MS = 86_400_000;
const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

function aUTC(iso: string | undefined): number | null {
  const m = iso ? RE_FECHA.exec(iso.slice(0, 10)) : null;
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(t) ? t : null;
}

function aISO(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function esHabil(ms: number, feriados: ReadonlySet<string>): boolean {
  const dow = new Date(ms).getUTCDay();
  return dow !== 0 && dow !== 6 && !feriados.has(aISO(ms));
}

/** Días entre dos fechas (inclusive) según el cómputo. 0 si las fechas no sirven. */
export function contarDias(
  fechaInicio: string,
  fechaFin: string,
  computo: "corridos" | "habiles",
  feriados: readonly string[] = [],
): number {
  const ini = aUTC(fechaInicio);
  const fin = aUTC(fechaFin);
  if (ini === null || fin === null || fin < ini) return 0;
  if (computo === "corridos") return Math.round((fin - ini) / DIA_MS) + 1;
  const set = new Set(feriados);
  let n = 0;
  for (let t = ini; t <= fin; t += DIA_MS) if (esHabil(t, set)) n++;
  return n;
}

/**
 * Fecha de término que corresponde a los días legales del permiso, contando
 * desde `fechaInicio`. En días hábiles, si el inicio cae en un día inhábil el
 * conteo parte en el siguiente hábil. `null` si el tipo no tiene días legales.
 */
export function fechaFinLegal(
  tipo: TipoAusencia,
  fechaInicio: string,
  feriados: readonly string[] = [],
): string | null {
  const regla = REGLAS_AUSENCIA[tipo];
  const ini = aUTC(fechaInicio);
  if (!regla.diasLegales || !regla.computo || ini === null) return null;
  if (regla.computo === "corridos") return aISO(ini + (regla.diasLegales - 1) * DIA_MS);
  const set = new Set(feriados);
  let contados = 0;
  let t = ini;
  for (let guardia = 0; guardia < 60; guardia++, t += DIA_MS) {
    if (esHabil(t, set)) contados++;
    if (contados === regla.diasLegales) return aISO(t);
  }
  return null;
}

/** Días que se guardan en la ausencia: hábiles o corridos según el tipo. */
export function diasDeAusencia(
  tipo: TipoAusencia,
  fechaInicio: string,
  fechaFin: string,
  feriados: readonly string[] = [],
): number {
  return contarDias(fechaInicio, fechaFin, REGLAS_AUSENCIA[tipo].computo ?? "corridos", feriados);
}

export interface ValidacionAusencia {
  errores: string[];
  advertencias: string[];
}

export function validarAusencia(
  a: Pick<AusenciaRRHH, "tipo" | "fechaInicio" | "fechaFin" | "folioLicencia" | "tipoLicencia">,
  feriados: readonly string[] = [],
): ValidacionAusencia {
  const errores: string[] = [];
  const advertencias: string[] = [];
  const regla = REGLAS_AUSENCIA[a.tipo];
  if (!regla) return { errores: ["Tipo de ausencia desconocido."], advertencias };

  const ini = aUTC(a.fechaInicio);
  const fin = aUTC(a.fechaFin);
  if (ini === null) errores.push("Falta la fecha de inicio.");
  if (fin === null) errores.push("Falta la fecha de término.");
  if (ini !== null && fin !== null && fin < ini) errores.push("La fecha de término es anterior a la de inicio.");
  if (errores.length) return { errores, advertencias };

  const corridos = contarDias(a.fechaInicio, a.fechaFin, "corridos");
  if (corridos > 366) errores.push("La ausencia no puede durar más de un año: regístrala por tramos.");

  if (a.tipo === "licencia_medica") {
    if (!a.folioLicencia?.trim()) advertencias.push("Falta el folio de la licencia: lo pide Previred y la fiscalización.");
    if (!a.tipoLicencia) advertencias.push("Indica el tipo de licencia (enfermedad común, accidente del trabajo, etc.).");
    if (a.tipoLicencia && !TIPOS_LICENCIA[a.tipoLicencia]) errores.push("Tipo de licencia no válido.");
  }

  if (regla.diasLegales && regla.computo) {
    const dias = contarDias(a.fechaInicio, a.fechaFin, regla.computo, feriados);
    if (dias > regla.diasLegales) {
      advertencias.push(
        `La ley da ${regla.diasLegales} días ${regla.computo === "habiles" ? "hábiles" : "corridos"} (${regla.baseLegal}); ` +
          `registras ${dias}. Los días extra son un beneficio de la empresa.`,
      );
    }
  }
  return { errores, advertencias };
}

/**
 * Ausencias vigentes del mismo trabajador que se cruzan con las fechas
 * dadas. Un día no puede estar cubierto por dos ausencias (por ejemplo, un
 * permiso durante una licencia): la licencia ya suspende la obligación de
 * trabajar, y contarlo dos veces descuadra la liquidación y Previred.
 */
export function ausenciasQueSeCruzan(
  existentes: readonly AusenciaRRHH[],
  nueva: Pick<AusenciaRRHH, "trabajadorId" | "fechaInicio" | "fechaFin">,
): AusenciaRRHH[] {
  return existentes.filter(
    (a) =>
      a.estado !== "anulada" &&
      a.trabajadorId === nueva.trabajadorId &&
      a.fechaInicio <= nueva.fechaFin &&
      a.fechaFin >= nueva.fechaInicio,
  );
}

// ── Efecto en el período ──────────────────────────────────────────────────

export interface TramoAusenciaPeriodo {
  id?: string;
  tipo: TipoAusencia;
  /** Primer y último día dentro del mes (YYYY-MM-DD). */
  desde: string;
  hasta: string;
  diasCalendario: number;
}

export interface ResumenAusenciasPeriodo {
  /** Días del mes cubiertos por licencia médica (los paga la entidad de salud). */
  diasLicencia: number;
  /** Días del mes de permiso sin goce (se descuentan). */
  diasSinGoce: number;
  /** Días del mes de permisos pagados por el empleador (no se descuentan). */
  diasPermisoPagado: number;
  /**
   * Días que el empleador NO remunera en el mes (licencia ∪ sin goce, sin
   * contar dos veces un día cubierto por ambos). En mes comercial: si cubren
   * el mes completo valen 30.
   */
  diasNoRemunerados: number;
  tramos: TramoAusenciaPeriodo[];
}

const RESUMEN_VACIO: ResumenAusenciasPeriodo = {
  diasLicencia: 0,
  diasSinGoce: 0,
  diasPermisoPagado: 0,
  diasNoRemunerados: 0,
  tramos: [],
};

function limitesMes(periodo: string): { inicio: number; fin: number; diasMes: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  const inicio = Date.UTC(anio, mes - 1, 1);
  const diasMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return { inicio, fin: inicio + (diasMes - 1) * DIA_MS, diasMes };
}

/** Pasa días de calendario del mes a la escala del mes comercial de 30 días. */
function aMesComercial(dias: number, diasMes: number): number {
  if (dias <= 0) return 0;
  if (dias >= diasMes) return 30;
  return Math.min(30, dias);
}

/**
 * Ausencias registradas de un trabajador que caen dentro de `periodo`
 * (YYYY-MM). Cuenta días de calendario dentro del mes; una ausencia que cruza
 * el cambio de mes aporta solo sus días de este mes.
 */
export function resumenAusenciasPeriodo(
  ausencias: readonly AusenciaRRHH[],
  trabajadorId: string,
  periodo: string,
): ResumenAusenciasPeriodo {
  const lim = limitesMes(periodo);
  if (!lim || !trabajadorId) return { ...RESUMEN_VACIO, tramos: [] };

  const licencia = new Set<number>();
  const sinGoce = new Set<number>();
  const pagado = new Set<number>();
  const tramos: TramoAusenciaPeriodo[] = [];

  for (const a of ausencias) {
    if (a.trabajadorId !== trabajadorId || a.estado === "anulada") continue;
    const regla = REGLAS_AUSENCIA[a.tipo];
    const ini = aUTC(a.fechaInicio);
    const fin = aUTC(a.fechaFin);
    if (!regla || ini === null || fin === null || fin < ini) continue;
    const desde = Math.max(ini, lim.inicio);
    const hasta = Math.min(fin, lim.fin);
    if (hasta < desde) continue;

    const destino = regla.efecto === "subsidio" ? licencia : regla.efecto === "descuento" ? sinGoce : pagado;
    for (let t = desde; t <= hasta; t += DIA_MS) destino.add(t);
    tramos.push({
      id: a.id,
      tipo: a.tipo,
      desde: aISO(desde),
      hasta: aISO(hasta),
      diasCalendario: Math.round((hasta - desde) / DIA_MS) + 1,
    });
  }

  const noRemunerados = new Set<number>([...licencia, ...sinGoce]);
  tramos.sort((x, y) => x.desde.localeCompare(y.desde));
  return {
    diasLicencia: aMesComercial(licencia.size, lim.diasMes),
    diasSinGoce: aMesComercial(sinGoce.size, lim.diasMes),
    diasPermisoPagado: aMesComercial(pagado.size, lim.diasMes),
    diasNoRemunerados: aMesComercial(noRemunerados.size, lim.diasMes),
    tramos,
  };
}

/** Días a remunerar una vez descontadas licencias y permisos sin goce. Nunca negativo. */
export function diasRemunerablesConAusencias(diasVigentes: number, resumen: Pick<ResumenAusenciasPeriodo, "diasNoRemunerados">): number {
  return Math.max(0, Math.min(30, diasVigentes) - Math.max(0, resumen.diasNoRemunerados));
}

/** Detalle legible para la liquidación y los avisos ("Licencia médica 12 días"). */
export function describirAusenciasPeriodo(resumen: ResumenAusenciasPeriodo): string[] {
  const out: string[] = [];
  if (resumen.diasLicencia > 0) out.push(`Licencia médica: ${resumen.diasLicencia} día${resumen.diasLicencia === 1 ? "" : "s"} (los paga la entidad de salud)`);
  if (resumen.diasSinGoce > 0) out.push(`Permiso sin goce: ${resumen.diasSinGoce} día${resumen.diasSinGoce === 1 ? "" : "s"} (se descuentan)`);
  if (resumen.diasPermisoPagado > 0) out.push(`Permisos pagados: ${resumen.diasPermisoPagado} día${resumen.diasPermisoPagado === 1 ? "" : "s"} corridos del mes (no se descuentan)`);
  return out;
}
