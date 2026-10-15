/**
 * Fechas del Portal del Trabajador.
 *
 * Las rutas `/api/portal/*` devuelven fechas en formas distintas según de dónde
 * vengan: milisegundos (marcajes), texto ISO o `yyyy-mm-dd` (solicitudes,
 * ausencias), o un Timestamp de Firestore serializado a JSON
 * (`{ _seconds, _nanoseconds }` desde el Admin SDK, `{ seconds, nanoseconds }`
 * desde el cliente). Pasar cualquiera de esas formas a `new Date(x)` sin más
 * produce «Invalid Date» en pantalla o un `RangeError` que bota la página
 * (pasaba en Documentos, Asistencia e Historial).
 *
 * Toda fecha que el portal muestre pasa por `aFecha`, que entiende las cuatro
 * formas y devuelve `null` si no hay una fecha válida; la pantalla muestra
 * entonces «—» en vez de un error.
 */

const ZONA = "America/Santiago";

/** Convierte cualquier forma de fecha que llega de la API en `Date`, o `null`. */
export function aFecha(valor: unknown): Date | null {
  if (valor == null || valor === "") return null;
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;

  if (typeof valor === "number") {
    if (!Number.isFinite(valor) || valor <= 0) return null;
    // Segundos (10 dígitos) o milisegundos (13 dígitos).
    const d = new Date(valor < 1e11 ? valor * 1000 : valor);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (typeof valor === "string") {
    const t = valor.trim();
    if (/^\d+$/.test(t)) return aFecha(Number(t));
    // `yyyy-mm-dd` solo: se fija al mediodía para que la zona horaria no lo
    // corra al día anterior (00:00 UTC es el día anterior en Chile).
    const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    const d = soloFecha ? new Date(`${t}T12:00:00`) : new Date(t);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (typeof valor === "object") {
    const o = valor as Record<string, unknown> & { toDate?: () => Date };
    if (typeof o.toDate === "function") {
      try {
        return aFecha(o.toDate());
      } catch {
        return null;
      }
    }
    const seg = typeof o.seconds === "number" ? o.seconds : typeof o._seconds === "number" ? o._seconds : null;
    if (seg != null) {
      const ns = typeof o.nanoseconds === "number" ? o.nanoseconds : typeof o._nanoseconds === "number" ? o._nanoseconds : 0;
      return aFecha(seg * 1000 + Math.floor(ns / 1e6));
    }
  }
  return null;
}

function formatear(valor: unknown, opciones: Intl.DateTimeFormatOptions, vacio: string): string {
  const d = aFecha(valor);
  if (!d) return vacio;
  return new Intl.DateTimeFormat("es-CL", { timeZone: ZONA, ...opciones }).format(d);
}

/** 14-10-2026 */
export function fechaCorta(valor: unknown, vacio = "—"): string {
  const d = aFecha(valor);
  if (!d) return vacio;
  const partes = new Intl.DateTimeFormat("es-CL", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric" })
    .formatToParts(d)
    .reduce<Record<string, string>>((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return `${partes.day}-${partes.month}-${partes.year}`;
}

/** 14 de octubre de 2026 */
export function fechaLarga(valor: unknown, vacio = "—"): string {
  return formatear(valor, { day: "numeric", month: "long", year: "numeric" }, vacio);
}

/** 08:05 */
export function hora(valor: unknown, vacio = "—"): string {
  return formatear(valor, { hour: "2-digit", minute: "2-digit", hour12: false }, vacio);
}

/** «septiembre de 2026» a partir de un periodo `yyyy-mm`. */
export function periodoLargo(periodo: string | null | undefined, vacio = "—"): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo ?? "");
  if (!m) return vacio;
  return formatear(`${m[1]}-${m[2]}-15`, { month: "long", year: "numeric" }, vacio);
}

/** `yyyy-mm-dd` en hora de Chile, para agrupar por día. */
export function claveDia(valor: unknown): string | null {
  const d = aFecha(valor);
  if (!d) return null;
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return p;
}
