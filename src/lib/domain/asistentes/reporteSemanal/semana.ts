/**
 * Reporte del domingo — semanas y calendario (America/Santiago).
 *
 * TODO el dominio trabaja con FECHAS CALENDARIO `yyyy-mm-dd` (strings), nunca
 * con instantes, salvo en las dos funciones que traducen un instante a la hora
 * de Chile (`fechaHoraChile`, `fechaChileDeValor`). Así el cambio de horario de
 * verano no puede correr una fecha ni cambiar el largo de la semana:
 *
 *  - Chile continental cambia la hora a las 24:00 del SÁBADO (primer sábado de
 *    abril: 24:00 → 23:00; primer sábado de septiembre: 24:00 → 01:00), de modo
 *    que el domingo dura 25 h (abril) o 23 h (septiembre). La semana lunes–
 *    domingo sigue siendo de 7 fechas calendario.
 *  - El domingo a las 18:00 hora local es 21:00 UTC en verano (UTC−3) y 22:00
 *    UTC en invierno (UTC−4): por eso `decidirEjecucionCron` mira la hora LOCAL
 *    y no la UTC.
 *
 * La semana es la ISO 8601 (lunes a domingo; la semana 1 es la que contiene el
 * 4 de enero). Clave: `yyyy-Www`, p. ej. `2026-W41`.
 *
 * Magallanes (America/Punta_Arenas, UTC−3 fijo) no se distingue: el reporte
 * usa la hora de Santiago para todas las obras.
 */

export const ZONA_HORARIA_CHILE = "America/Santiago";
/** Hora local (24 h) desde la cual el domingo se considera "cierre de semana". */
export const HORA_CIERRE_DOMINGO = 18;

export interface SemanaReporte {
  /** `yyyy-Www` (ISO 8601). Es también el id del documento. */
  clave: string;
  /** Año ISO (puede diferir del año calendario cerca del 1 de enero). */
  anio: number;
  /** Número de semana ISO, 1–53. */
  semana: number;
  /** Lunes, `yyyy-mm-dd`. */
  inicio: string;
  /** Domingo, `yyyy-mm-dd`. */
  fin: string;
}

const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
export const RE_CLAVE_SEMANA = /^(\d{4})-W(\d{2})$/;

function partes(iso: string): [number, number, number] | null {
  const m = RE_FECHA.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return [y, mo, d];
}

/** ¿Es una fecha calendario `yyyy-mm-dd` real (rechaza 2026-02-30)? */
export function esFechaISO(valor: unknown): valor is string {
  return typeof valor === "string" && partes(valor) !== null;
}

function aUTC(iso: string): number {
  const p = partes(iso);
  if (!p) throw new RangeError(`Fecha inválida: ${iso}`);
  return Date.UTC(p[0], p[1] - 1, p[2]);
}

function deUTC(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Suma `dias` (puede ser negativo) con aritmética de calendario. */
export function sumarDias(iso: string, dias: number): string {
  return deUTC(aUTC(iso) + dias * 86_400_000);
}

/** Días de calendario de `desde` a `hasta` (positivo si `hasta` es posterior). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aUTC(hasta) - aUTC(desde)) / 86_400_000);
}

/** Día de la semana ISO: lunes = 1 … domingo = 7. */
export function diaSemanaISO(iso: string): number {
  const d = new Date(aUTC(iso)).getUTCDay();
  return d === 0 ? 7 : d;
}

/** Semana ISO (lunes–domingo) que contiene la fecha. */
export function semanaDeFecha(iso: string): SemanaReporte {
  const lunes = sumarDias(iso, 1 - diaSemanaISO(iso));
  // El jueves de la semana decide el año ISO.
  const jueves = sumarDias(lunes, 3);
  const anio = Number(jueves.slice(0, 4));
  const primerJueves = (() => {
    // Jueves de la semana 1: el de la semana que contiene el 4 de enero.
    const cuatro = `${anio}-01-04`;
    const lunes1 = sumarDias(cuatro, 1 - diaSemanaISO(cuatro));
    return sumarDias(lunes1, 3);
  })();
  const semana = 1 + Math.round(diasEntre(primerJueves, jueves) / 7);
  return {
    clave: `${anio}-W${String(semana).padStart(2, "0")}`,
    anio,
    semana,
    inicio: lunes,
    fin: sumarDias(lunes, 6),
  };
}

/** Semana a partir de su clave `yyyy-Www`, o `null` si no es válida. */
export function semanaDesdeClave(clave: string): SemanaReporte | null {
  const m = RE_CLAVE_SEMANA.exec(clave);
  if (!m) return null;
  const anio = Number(m[1]);
  const semana = Number(m[2]);
  if (semana < 1 || semana > 53) return null;
  const cuatro = `${anio}-01-04`;
  const lunes1 = sumarDias(cuatro, 1 - diaSemanaISO(cuatro));
  const lunes = sumarDias(lunes1, (semana - 1) * 7);
  const s = semanaDeFecha(lunes);
  // Rechaza la "semana 53" de un año que solo tiene 52 (resolvería a otra clave).
  return s.clave === clave ? s : null;
}

export function claveSemana(iso: string): string {
  return semanaDeFecha(iso).clave;
}

/** Semana inmediatamente anterior. */
export function semanaAnterior(s: SemanaReporte): SemanaReporte {
  return semanaDeFecha(sumarDias(s.inicio, -7));
}

/** Los 7 días de la semana (lunes → domingo). */
export function diasDeSemana(s: SemanaReporte): string[] {
  return Array.from({ length: 7 }, (_, i) => sumarDias(s.inicio, i));
}

/** ¿La fecha cae dentro de la semana (inclusive)? */
export function fechaEnSemana(iso: string | null | undefined, s: { inicio: string; fin: string }): boolean {
  return typeof iso === "string" && esFechaISO(iso) && iso >= s.inicio && iso <= s.fin;
}

// ── Hora de Chile ───────────────────────────────────────────────────────────

export interface FechaHoraChile {
  /** `yyyy-mm-dd` calendario en Chile. */
  fecha: string;
  hora: number;
  minuto: number;
  /** Lunes = 1 … domingo = 7. */
  diaSemana: number;
}

const FORMATO_CHILE = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_HORARIA_CHILE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Traduce un instante a fecha y hora locales de Chile (respeta el horario de verano). */
export function fechaHoraChile(instante: Date): FechaHoraChile {
  if (Number.isNaN(instante.getTime())) throw new RangeError("Instante inválido");
  const p = FORMATO_CHILE.formatToParts(instante);
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const fecha = `${v("year")}-${v("month")}-${v("day")}`;
  // Algunos motores devuelven "24" a medianoche aun con h23; se normaliza.
  const hora = Number(v("hour")) % 24;
  return { fecha, hora, minuto: Number(v("minute")), diaSemana: diaSemanaISO(fecha) };
}

/**
 * Fecha calendario de Chile de un valor de Firestore: ISO `yyyy-mm-dd…`,
 * `Date`, `Timestamp` (`toDate`) o `{seconds}` / `{_seconds}`. Un string de solo
 * fecha se devuelve tal cual (ya es calendario); uno con hora se convierte a
 * hora de Chile. `null` si no se puede interpretar.
 */
export function fechaChileDeValor(valor: unknown): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "string") {
    const t = valor.trim();
    if (RE_FECHA.test(t)) return esFechaISO(t) ? t : null;
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? null : fechaHoraChile(d).fecha;
  }
  let d: Date | null = null;
  if (valor instanceof Date) d = valor;
  else if (typeof valor === "number") d = new Date(valor);
  else if (typeof valor === "object") {
    const o = valor as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof o.toDate === "function") d = o.toDate();
    else if (typeof o.seconds === "number") d = new Date(o.seconds * 1000);
    else if (typeof o._seconds === "number") d = new Date(o._seconds * 1000);
  }
  return d && !Number.isNaN(d.getTime()) ? fechaHoraChile(d).fecha : null;
}

/**
 * Fecha calendario de una fecha del Gantt. El Gantt guarda `Date` (Timestamp):
 * los creados en el navegador de Chile son medianoche LOCAL (03:00/04:00 UTC) y
 * los que vienen de `new Date("yyyy-mm-dd")` son medianoche UTC. Un instante
 * exactamente a las 00:00:00 UTC se lee como fecha calendario UTC (de lo
 * contrario correría un día hacia atrás); cualquier otro, en hora de Chile.
 */
export function fechaCalendarioDeGantt(valor: unknown): string | null {
  const f = fechaChileDeValor(valor);
  if (f === null) return null;
  let d: Date | null = null;
  if (valor instanceof Date) d = valor;
  else if (typeof valor === "string" && !RE_FECHA.test(valor.trim())) d = new Date(valor);
  else if (valor && typeof valor === "object") {
    const o = valor as { toDate?: () => Date; seconds?: number; _seconds?: number };
    d = typeof o.toDate === "function" ? o.toDate() : typeof (o.seconds ?? o._seconds) === "number" ? new Date((o.seconds ?? o._seconds)! * 1000) : null;
  }
  if (d && !Number.isNaN(d.getTime()) && d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0) {
    return d.toISOString().slice(0, 10);
  }
  return f;
}

// ── Decisión del cron ───────────────────────────────────────────────────────

export type MotivoCron = "ejecutar" | "no_es_domingo" | "antes_de_hora" | "ya_generado";

export interface DecisionCron {
  ejecutar: boolean;
  motivo: MotivoCron;
  /** Semana a reportar: la que contiene el "ahora" local. */
  semana: SemanaReporte;
  /** `hh:mm` local de Chile, para registrar en el log. */
  horaLocal: string;
}

/**
 * ¿Corresponde generar ahora el reporte de esta obra?
 *
 * Solo si, en HORA DE CHILE, hoy es domingo, ya son las 18:00 o más, y la
 * semana aún no tiene reporte (`yaGenerado`). El cron se dispara a las 22:00
 * UTC: eso son las 18:00 (invierno, UTC−4) o las 19:00 (verano, UTC−3), así que
 * ambas estaciones quedan cubiertas y esta función descarta cualquier disparo
 * fuera de ventana (reintentos, ejecuciones manuales del endpoint, etc.).
 */
export function decidirEjecucionCron(entrada: {
  ahora: Date;
  yaGenerado: boolean;
  horaMinima?: number;
}): DecisionCron {
  const local = fechaHoraChile(entrada.ahora);
  const semana = semanaDeFecha(local.fecha);
  const horaMinima = entrada.horaMinima ?? HORA_CIERRE_DOMINGO;
  const horaLocal = `${String(local.hora).padStart(2, "0")}:${String(local.minuto).padStart(2, "0")}`;
  const base = { semana, horaLocal };
  if (local.diaSemana !== 7) return { ...base, ejecutar: false, motivo: "no_es_domingo" };
  if (local.hora < horaMinima) return { ...base, ejecutar: false, motivo: "antes_de_hora" };
  if (entrada.yaGenerado) return { ...base, ejecutar: false, motivo: "ya_generado" };
  return { ...base, ejecutar: true, motivo: "ejecutar" };
}
