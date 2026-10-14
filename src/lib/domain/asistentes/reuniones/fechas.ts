/**
 * Aritmética de fechas de calendario (`YYYY-MM-DD`) sin zona horaria.
 * Todo en UTC sobre fechas "planas": no hay desfase de un día por huso.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** ¿Es una fecha de calendario real (rechaza 2026-02-31)? */
export function esFechaISO(v: unknown): v is string {
  if (typeof v !== "string") return false;
  const m = ISO.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === v;
}

function aUTC(iso: string): Date {
  const m = ISO.exec(iso)!;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function aISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function sumarDias(iso: string, dias: number): string {
  const d = aUTC(iso);
  d.setUTCDate(d.getUTCDate() + dias);
  return aISO(d);
}

/** Días de calendario de `desde` a `hasta` (positivo si `hasta` es posterior). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aUTC(hasta).getTime() - aUTC(desde).getTime()) / 86_400_000);
}

/** 0 = domingo … 6 = sábado. */
export function diaDeSemana(iso: string): number {
  return aUTC(iso).getUTCDay();
}

/** Lunes de la semana (lunes–domingo) que contiene `iso`. */
export function lunesDe(iso: string): string {
  const dow = diaDeSemana(iso);
  return sumarDias(iso, -((dow + 6) % 7));
}

/**
 * Días hábiles (lunes a viernes) entre dos fechas: cuenta los días hábiles
 * posteriores a `desde` hasta `hasta` inclusive. Negativo si `hasta` < `desde`.
 * Mismo criterio que `diasHabilesEntre` de programacionService (que importa el
 * SDK de cliente y por eso no se usa desde el dominio).
 */
export function diasHabilesEntre(desde: string, hasta: string): number {
  if (desde === hasta) return 0;
  if (desde > hasta) return -diasHabilesEntre(hasta, desde);
  let n = 0;
  const d = aUTC(desde);
  const fin = aUTC(hasta).getTime();
  while (d.getTime() < fin) {
    d.setUTCDate(d.getUTCDate() + 1);
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) n++;
  }
  return n;
}

/** Último día del mes de `iso`. */
export function finDeMes(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return aISO(new Date(Date.UTC(y, m, 0)));
}

/** Parte `YYYY-MM-DD` de un ISO con hora; `null` si no hay una fecha válida. */
export function soloFecha(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const f = v.trim().slice(0, 10);
  return esFechaISO(f) ? f : null;
}
