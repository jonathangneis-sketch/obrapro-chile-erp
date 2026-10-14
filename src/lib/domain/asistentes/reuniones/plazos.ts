/**
 * Resolución DETERMINISTA de plazos dichos en una reunión («para el viernes»,
 * «el 15 de noviembre», «en 3 días») a una fecha de calendario.
 *
 * El modelo solo copia el plazo tal como se dijo (`plazoTexto`); la fecha la
 * calcula este código respecto de la fecha de la reunión (principio 1: las
 * fechas no las inventa el LLM). Lo ambiguo («la próxima semana», «pronto»)
 * devuelve `null`: la persona pone la fecha, no se adivina.
 */

import { diaDeSemana, esFechaISO, finDeMes, sumarDias } from "./fechas";

const MESES: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

const DIAS: Record<string, number> = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
};

const NUMEROS: Record<string, number> = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7,
  ocho: 8, nueve: 9, diez: 10, quince: 15,
};

function limpiar(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[.,;¡!¿?()"“”]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fechaValida(y: number, m: number, d: number): string | null {
  const iso = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return esFechaISO(iso) ? iso : null;
}

/** Día y mes sin año: el próximo que caiga en o después de la reunión. */
function proximaOcurrencia(d: number, m: number, reunionISO: string): string | null {
  const y = Number(reunionISO.slice(0, 4));
  const este = fechaValida(y, m, d);
  if (este && este >= reunionISO) return este;
  return fechaValida(y + 1, m, d);
}

function numero(t: string): number | null {
  if (/^\d+$/.test(t)) return Number(t);
  return NUMEROS[t] ?? null;
}

/**
 * @returns la fecha `YYYY-MM-DD` o `null` si el plazo no se puede resolver con
 *          certeza. Un día de la semana es siempre el PRÓXIMO (estrictamente
 *          posterior a la reunión: «el lunes» dicho un lunes es el siguiente).
 */
export function resolverPlazo(plazoTexto: string | null | undefined, reunionISO: string): string | null {
  if (!plazoTexto || !esFechaISO(reunionISO)) return null;
  const t = limpiar(plazoTexto);
  if (!t) return null;
  let m: RegExpExecArray | null;

  // ISO completo
  m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(t);
  if (m) return fechaValida(Number(m[1]), Number(m[2]), Number(m[3]));

  // dd/mm/aaaa, dd-mm-aaaa (año de 2 o 4 dígitos)
  m = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})\b/.exec(t);
  if (m) {
    const anio = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return fechaValida(anio, Number(m[2]), Number(m[1]));
  }

  // dd de <mes> [de aaaa]
  m = /\b(\d{1,2}) de ([a-z]+)(?: de (\d{4}))?\b/.exec(t);
  if (m && MESES[m[2]]) {
    if (m[3]) return fechaValida(Number(m[3]), MESES[m[2]], Number(m[1]));
    return proximaOcurrencia(Number(m[1]), MESES[m[2]], reunionISO);
  }

  // dd/mm  o  dd-mm (sin año)
  m = /\b(\d{1,2})[/-](\d{1,2})\b/.exec(t);
  if (m) return proximaOcurrencia(Number(m[1]), Number(m[2]), reunionISO);

  if (/\bpasado manana\b/.test(t)) return sumarDias(reunionISO, 2);
  if (/\bmanana\b/.test(t)) return sumarDias(reunionISO, 1);
  if (/\b(hoy|al final del dia|a fin del dia)\b/.test(t)) return reunionISO;

  // en N dias / dentro de N dias / en N semanas
  m = /\b(?:en|dentro de) (\w+) (dias?|semanas?)\b/.exec(t);
  if (m) {
    const n = numero(m[1]);
    if (n !== null && n > 0 && n <= 365) return sumarDias(reunionISO, m[2].startsWith("semana") ? n * 7 : n);
    return null;
  }

  if (/\b(fin de mes|fines de mes|a fin del mes|final de mes)\b/.test(t)) return finDeMes(reunionISO);

  // día de la semana: el próximo (estrictamente posterior)
  for (const [nombre, dow] of Object.entries(DIAS)) {
    if (new RegExp(`\\b${nombre}\\b`).test(t)) {
      let delta = (dow - diaDeSemana(reunionISO) + 7) % 7;
      if (delta === 0) delta = 7;
      return sumarDias(reunionISO, delta);
    }
  }

  return null;
}
