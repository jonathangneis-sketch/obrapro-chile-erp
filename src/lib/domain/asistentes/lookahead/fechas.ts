/**
 * Lookahead — aritmética de fechas calendario (pura, sin zona horaria).
 *
 * Toda fecha del motor es un "YYYY-MM-DD" que representa un día calendario en
 * Chile. Las operaciones se hacen sobre el número de día (días desde
 * 1970-01-01, vía Date.UTC), nunca con `new Date("YYYY-MM-DD")` en hora local:
 * eso corre los días hacia atrás en UTC-3/-4 (ver `utils/fechaChile.ts`).
 *
 * La única función que toca la zona horaria es `fechaEnSantiago`, que
 * convierte un instante (p. ej. un Timestamp de Firestore o "ahora") al día
 * calendario que se vive en America/Santiago.
 */

export const ZONA_CHILE = "America/Santiago";

const FORMATO_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_DIA = 86_400_000;

/** ¿Es un "YYYY-MM-DD" que existe en el calendario (rechaza 2026-02-30)? */
export function esFechaISO(valor: unknown): valor is string {
  if (typeof valor !== "string") return false;
  const m = FORMATO_ISO.exec(valor);
  if (!m) return false;
  const a = Number(m[1]);
  const mes = Number(m[2]);
  const d = Number(m[3]);
  if (mes < 1 || mes > 12 || d < 1) return false;
  const t = new Date(Date.UTC(a, mes - 1, d));
  return t.getUTCFullYear() === a && t.getUTCMonth() === mes - 1 && t.getUTCDate() === d;
}

/** Número de día (días desde 1970-01-01). Lanza si la fecha no es válida. */
export function numeroDeDia(fecha: string): number {
  if (!esFechaISO(fecha)) throw new RangeError(`Fecha inválida: ${String(fecha)}`);
  const m = FORMATO_ISO.exec(fecha)!;
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_DIA);
}

export function desdeNumeroDeDia(n: number): string {
  const d = new Date(n * MS_DIA);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${String(d.getUTCFullYear()).padStart(4, "0")}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

export function sumarDias(fecha: string, dias: number): string {
  return desdeNumeroDeDia(numeroDeDia(fecha) + dias);
}

/** Días de calendario de `a` a `b` (positivo si `b` es posterior). */
export function diasEntre(a: string, b: string): number {
  return numeroDeDia(b) - numeroDeDia(a);
}

/** Compara dos fechas ISO válidas: <0 si a<b, 0 si iguales, >0 si a>b. */
export function compararFechas(a: string, b: string): number {
  return numeroDeDia(a) - numeroDeDia(b);
}

/** 1 = lunes … 7 = domingo. */
export function diaIsoDeSemana(fecha: string): number {
  // 1970-01-01 fue jueves (4).
  const n = numeroDeDia(fecha);
  return ((((n + 3) % 7) + 7) % 7) + 1;
}

export function lunesDeSemana(fecha: string): string {
  return sumarDias(fecha, -(diaIsoDeSemana(fecha) - 1));
}

export function domingoDeSemana(fecha: string): string {
  return sumarDias(lunesDeSemana(fecha), 6);
}

export interface SemanaIso {
  /** Año ISO (puede diferir del año calendario cerca de fin de año). */
  anio: number;
  semana: number;
  /** "2026-W42" */
  etiqueta: string;
}

/** Semana ISO 8601: la semana pertenece al año que contiene su jueves. */
export function semanaIso(fecha: string): SemanaIso {
  const lunes = lunesDeSemana(fecha);
  const jueves = sumarDias(lunes, 3);
  const anio = Number(jueves.slice(0, 4));
  const primerJueves = (() => {
    const ene4 = `${anio}-01-04`; // el 4 de enero siempre cae en la semana 1
    return sumarDias(lunesDeSemana(ene4), 3);
  })();
  const semana = Math.floor(diasEntre(primerJueves, jueves) / 7) + 1;
  return { anio, semana, etiqueta: `${anio}-W${String(semana).padStart(2, "0")}` };
}

/**
 * Día calendario ("YYYY-MM-DD") que se vive en Chile en el instante dado.
 * Ej.: 2026-10-12T02:00Z es domingo 11 en Santiago (UTC-3), no lunes 12.
 */
export function fechaEnSantiago(instante: Date): string {
  if (Number.isNaN(instante.getTime())) throw new RangeError("Instante inválido");
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_CHILE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instante);
}

/** "dd-mm-aaaa" para mostrar; "—" si no hay fecha válida. */
export function formatoCorto(fecha: string | null | undefined): string {
  if (!fecha || !esFechaISO(fecha)) return "—";
  return `${fecha.slice(8, 10)}-${fecha.slice(5, 7)}-${fecha.slice(0, 4)}`;
}

/** "dd-mm" para encabezados de semana. */
export function formatoDiaMes(fecha: string): string {
  return esFechaISO(fecha) ? `${fecha.slice(8, 10)}-${fecha.slice(5, 7)}` : "—";
}
