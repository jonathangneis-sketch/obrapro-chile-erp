/**
 * Reporte del domingo — formato de cifras para pantalla, PDF y correo.
 *
 * Una sola forma de escribir un porcentaje, un SPI o una fecha: la UI, el PDF, el
 * correo y la plantilla del resumen usan estas funciones, de modo que el mismo
 * dato se ve igual en todas partes (y el validador de números ve lo mismo que el
 * lector). Solo FORMATEAN; no calculan.
 */
import { fechaCorteDe } from "./armarReporte";
import type { SemanaReporte } from "./semana";
import type { CifrasSemanales } from "./tipos";

/** "42,5" (es-CL), hasta `maxDec` decimales. */
export function fmt(n: number, maxDec = 1): string {
  return n.toLocaleString("es-CL", { maximumFractionDigits: maxDec, minimumFractionDigits: 0 });
}

/** SPI con dos decimales fijos: "0,90". */
export function fmtSpi(n: number): string {
  return n.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "12-10-2026" desde "2026-10-12". */
export function fmtFecha(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

/** "12-10" desde "2026-10-12". */
export function fmtFechaCorta(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}-${m}`;
}

export const pct = (n: number | null, dec = 1): string => (n === null ? "—" : `${fmt(n, dec)} %`);
export const spi = (n: number | null): string => (n === null ? "—" : fmtSpi(n));
/** Puntos porcentuales con signo: "+3,5" / "−7". */
export function puntos(n: number | null): string {
  if (n === null) return "—";
  const signo = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${signo}${fmt(Math.abs(n))}`;
}

/** "Semana 42/2026 · 12-10 al 18-10". */
export function etiquetaSemana(s: SemanaReporte): string {
  return `Semana ${s.semana}/${s.anio} · ${fmtFechaCorta(s.inicio)} al ${fmtFechaCorta(s.fin)}`;
}

export interface CifraClave {
  etiqueta: string;
  valor: string;
}

/** Las cifras principales del reporte, ya formateadas, en el orden en que se muestran. */
export function cifrasClave(c: CifrasSemanales): CifraClave[] {
  const i = c.indicadores;
  const sinDato = (ok: boolean, v: string) => (ok ? v : "Sin datos");
  return [
    { etiqueta: "Avance real acumulado", valor: pct(i.realAcumulado) },
    { etiqueta: "Avance programado acumulado", valor: pct(i.programadoAcumulado) },
    { etiqueta: "SPI semanal", valor: spi(i.spiSemanal) },
    { etiqueta: "SPI acumulado", valor: spi(i.spiAcumulado) },
    { etiqueta: "PPC de la semana", valor: c.ppc.ppc === null ? "—" : `${c.ppc.ppc} %` },
    { etiqueta: "Fotos de la semana", valor: String(c.fotos.total) },
    { etiqueta: "RDI abiertas", valor: sinDato(c.incidencias.rdi.disponible, String(c.incidencias.rdi.abiertas)) },
    { etiqueta: "NCR abiertas", valor: sinDato(c.incidencias.ncr.disponible, String(c.incidencias.ncr.abiertas)) },
    { etiqueta: "Accidentes en la semana", valor: sinDato(c.incidencias.sso.disponible, String(c.incidencias.sso.accidentesSemana)) },
  ];
}

/** Fecha hasta la que llegan los datos, formateada. */
export function etiquetaCorte(c: CifrasSemanales): string {
  return fmtFecha(fechaCorteDe(c));
}
