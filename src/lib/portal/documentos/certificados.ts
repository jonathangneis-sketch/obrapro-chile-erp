/**
 * Certificados que el trabajador pide desde el portal: antigüedad laboral y
 * cotizaciones previsionales. Lógica pura (fechas en hora de Chile, validación
 * del rango y número de referencia); el PDF lo arma
 * `@/lib/services/pdf/certificadoPortalPdfService`.
 */

import { aFecha } from "@/lib/portal/fechas";
import { periodosEnRango } from "@/lib/domain/hr/cotizacionesPagadas";

const ZONA = "America/Santiago";

interface PartesFecha {
  anio: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
}

/** Año, mes, día y hora en Chile (el servidor corre en UTC). */
export function partesEnChile(valor: unknown): PartesFecha | null {
  const d = aFecha(valor);
  if (!d) return null;
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(d)
    .reduce<Record<string, number>>((acc, x) => (x.type === "literal" ? acc : { ...acc, [x.type]: Number(x.value) }), {});
  return { anio: p.year, mes: p.month, dia: p.day, hora: p.hour, minuto: p.minute };
}

/**
 * Antigüedad en texto («2 años y 3 meses»), contando meses completos. No
 * redondea hacia arriba: el certificado se presenta ante bancos y arrendadores.
 */
export function antiguedadTexto(fechaIngreso: unknown, hoy: unknown = new Date()): string {
  const i = partesEnChile(fechaIngreso);
  const h = partesEnChile(hoy);
  if (!i || !h) return "—";
  let meses = (h.anio - i.anio) * 12 + (h.mes - i.mes);
  if (h.dia < i.dia) meses -= 1;
  if (meses < 0) return "—";
  if (meses < 1) return "menos de 1 mes";
  if (meses < 12) return `${meses} ${meses === 1 ? "mes" : "meses"}`;
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  const a = `${anios} ${anios === 1 ? "año" : "años"}`;
  return resto > 0 ? `${a} y ${resto} ${resto === 1 ? "mes" : "meses"}` : a;
}

/** Número de referencia del certificado: «CERT-20261015-1432». No es un registro: solo identifica la emisión. */
export function numeroCertificado(ahora: unknown = new Date()): string {
  const p = partesEnChile(ahora);
  if (!p) return "CERT";
  const dos = (n: number) => String(n).padStart(2, "0");
  return `CERT-${p.anio}${dos(p.mes)}${dos(p.dia)}-${dos(p.hora)}${dos(p.minuto)}`;
}

/** Tope del rango del certificado de cotizaciones, igual que `periodosEnRango` (5 años). */
export const MAX_MESES_CERTIFICADO = 60;

export type RangoCotizaciones = { ok: true; desde: string; hasta: string } | { ok: false; error: string };

/** Valida `desde` y `hasta` (`yyyy-mm`) que llegan por la URL. */
export function validarRangoCotizaciones(desde: unknown, hasta: unknown): RangoCotizaciones {
  if (typeof desde !== "string" || typeof hasta !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(desde) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(hasta)) {
    return { ok: false, error: "Elige el mes de inicio y el mes de término." };
  }
  if (desde > hasta) return { ok: false, error: "El mes de inicio no puede ser posterior al mes de término." };
  const meses = periodosEnRango(desde, hasta, MAX_MESES_CERTIFICADO + 1).length;
  if (meses > MAX_MESES_CERTIFICADO) return { ok: false, error: "El certificado cubre como máximo 5 años (60 meses)." };
  return { ok: true, desde, hasta };
}

/** Estados en que la persona sigue vinculada a la empresa y puede pedir certificado de antigüedad. */
export const ESTADOS_CON_VINCULO = ["activo", "licencia", "suspendido"];
