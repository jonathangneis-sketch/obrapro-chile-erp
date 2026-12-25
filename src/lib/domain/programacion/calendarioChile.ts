/**
 * Calendario de días hábiles de Chile para la programación de obra.
 *
 * Día hábil = lunes a viernes que no sea feriado legal. Los feriados NO se
 * duplican aquí: se reutiliza la tabla 2026-2027 que ya usa RR.HH. (ausencias,
 * finiquitos, portal) en `@/lib/utils/vacaciones`, para que obra y personal
 * cuenten los mismos días. Esa tabla trae los feriados nacionales con los
 * traslados a lunes de la Ley 19.668; los regionales no se incluyen. Esta
 * sesión no pudo contrastarla con el calendario oficial en línea: si el
 * Gobierno decreta un feriado nuevo (p. ej. por elecciones), hay que agregarlo
 * allá.
 *
 * Fuera de 2026-2027 solo se saltan sábados y domingos; `calendarioCubre`
 * permite avisarlo en pantalla en vez de mostrar fechas como si fueran exactas.
 *
 * Todas las funciones trabajan con fechas "YYYY-MM-DD" y aritmética UTC a
 * mediodía, así el resultado no cambia con la zona horaria del equipo.
 */
import { FERIADOS_NACIONALES } from "@/lib/utils/vacaciones";

const FERIADOS = new Set<string>(FERIADOS_NACIONALES);
const ANIOS_CON_FERIADOS = new Set<number>(
  FERIADOS_NACIONALES.map((f) => Number(f.slice(0, 4))),
);

function aFecha(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

function aISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** ¿La fecha es feriado nacional conocido? */
export function esFeriadoChile(iso: string): boolean {
  return FERIADOS.has(iso);
}

/** Lunes a viernes y no feriado. */
export function esDiaHabil(iso: string): boolean {
  const dia = aFecha(iso).getUTCDay();
  return dia !== 0 && dia !== 6 && !FERIADOS.has(iso);
}

/** ¿Hay feriados cargados para el año de esta fecha? */
export function calendarioCubre(iso: string): boolean {
  return ANIOS_CON_FERIADOS.has(Number(iso.slice(0, 4)));
}

/** La misma fecha si es hábil; si no, el siguiente día hábil. */
export function proximoDiaHabil(iso: string): string {
  const d = aFecha(iso);
  while (!esDiaHabil(aISO(d))) d.setUTCDate(d.getUTCDate() + 1);
  return aISO(d);
}

/**
 * Suma `dias` días hábiles (negativo resta). Con 0 mueve la fecha al siguiente
 * día hábil si no lo era.
 */
export function sumarDiasHabiles(iso: string, dias: number): string {
  if (dias === 0) return proximoDiaHabil(iso);
  const paso = dias < 0 ? -1 : 1;
  const d = aFecha(iso);
  let agregados = 0;
  while (agregados < Math.abs(dias)) {
    d.setUTCDate(d.getUTCDate() + paso);
    if (esDiaHabil(aISO(d))) agregados++;
  }
  return aISO(d);
}

/** Días hábiles transcurridos entre dos fechas (no cuenta el día de inicio). Negativo si `fin` es anterior. */
export function diasHabilesEntre(inicioIso: string, finIso: string): number {
  if (inicioIso > finIso) return -diasHabilesEntre(finIso, inicioIso);
  const d = aFecha(inicioIso);
  const fin = aFecha(finIso);
  let dias = 0;
  while (d < fin) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (esDiaHabil(aISO(d))) dias++;
  }
  return dias;
}
