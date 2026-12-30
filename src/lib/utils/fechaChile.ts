/**
 * Fechas en formato chileno (dd-mm-aaaa) sin el desfase de un día.
 *
 * `new Date("2026-08-13")` interpreta la cadena como medianoche UTC; al
 * formatearla en hora de Chile (UTC-3/-4) resulta "12-08-2026". Los
 * documentos de Finanzas, Abastecimiento y RRHH guardan fechas como
 * `YYYY-MM-DD` (sin hora), de modo que mostrarlas con
 * `new Date(x).toLocaleDateString("es-CL")` las corría un día hacia atrás —
 * justo en los vencimientos, donde un día cambia si la factura está vencida.
 *
 * Esta función lee `YYYY-MM-DD` (o el prefijo de un ISO completo con hora)
 * como fecha calendario local, sin pasar por UTC.
 */

type FechaEntrada =
  string | number | Date | { toDate: () => Date } | null | undefined;

const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Período mensual (p. ej. el de una liquidación): no tiene día. */
const SOLO_MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Convierte a `Date` local. Las fechas `YYYY-MM-DD` se anclan a mediodía local. */
export function aFechaLocal(value: FechaEntrada): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string") {
    const m = SOLO_FECHA.exec(value.trim());
    if (m) {
      const d = new Date(
        Number(m[1]),
        Number(m[2]) - 1,
        Number(m[3]),
        12,
        0,
        0,
      );
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === "number") {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof (value as { toDate?: unknown }).toDate === "function") {
    const d = (value as { toDate: () => Date }).toDate();
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Fecha calendario chilena `dd-mm-aaaa`; datos ausentes se declaran explícitamente. */
export function formatFechaCL(
  value: FechaEntrada,
  vacio = "Sin registro",
): string {
  // Un período «2026-12» se muestra 12-2026: leído como fecha UTC salía 30-11-2026.
  const mes = typeof value === "string" ? SOLO_MES.exec(value.trim()) : null;
  if (mes) return `${mes[2]}-${mes[1]}`;
  const d = aFechaLocal(value);
  if (!d) return vacio;
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: "America/Santiago",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function inicioDelDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Días de calendario entre hoy y `value`: positivo = faltan, 0 = hoy,
 * negativo = pasó. `null` si la fecha no es válida.
 */
export function diasHastaFecha(
  value: FechaEntrada,
  hoy: Date = new Date(),
): number | null {
  const f = aFechaLocal(value);
  if (!f) return null;
  const ms = inicioDelDia(f).getTime() - inicioDelDia(hoy).getTime();
  return Math.round(ms / 86_400_000);
}

/**
 * ¿Está vencida? Un documento que vence HOY todavía no está vencido: lo está
 * desde mañana. Comparar `new Date("2026-09-30") < new Date()` lo marcaba
 * vencido desde la medianoche UTC del mismo día de vencimiento.
 */
export function esFechaVencida(
  value: FechaEntrada,
  hoy: Date = new Date(),
): boolean {
  const dias = diasHastaFecha(value, hoy);
  return dias !== null && dias < 0;
}

/** Medianoche local del día de `value`, para comparar contra rangos de días. */
export function aInicioDeDia(value: FechaEntrada): Date | null {
  const f = aFechaLocal(value);
  return f ? inicioDelDia(f) : null;
}

/** `YYYY-MM-DD` en hora LOCAL (no UTC): después de las ~20:00 en Chile `toISOString()` ya da el día siguiente. */
export function fechaISOLocal(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Fecha local `YYYY-MM-DD` desplazada `dias` días desde `desde` (hoy por defecto). */
export function fechaISOLocalMasDias(
  dias: number,
  desde: Date = new Date(),
): string {
  const d = new Date(
    desde.getFullYear(),
    desde.getMonth(),
    desde.getDate() + dias,
    12,
  );
  return fechaISOLocal(d);
}

/**
 * `YYYY-MM-DD` de HOY en hora de Chile, independiente de la zona horaria del
 * proceso. En el servidor (Vercel corre en UTC) `new Date().toISOString()`
 * daba el día siguiente desde las ~20:00 hora de Chile.
 */
export function fechaISOChile(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santiago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Suma días a una fecha `YYYY-MM-DD` con aritmética de calendario (sin depender de la zona horaria). */
export function sumarDiasISO(iso: string, dias: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}


/**
 * Fecha de calendario "YYYY-MM-DD" → instante a las 12:00 UTC, para guardar
 * en un Timestamp. Mediodía UTC cae en el mismo día en Chile (UTC−3/−4) y en
 * el servidor (UTC). Guardar medianoche local corría la fecha un día al
 * mostrarla en otra zona (p. ej. el 30-11 aparecía como 29-11).
 */
export function fechaCalendarioAMediodiaUTC(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}
