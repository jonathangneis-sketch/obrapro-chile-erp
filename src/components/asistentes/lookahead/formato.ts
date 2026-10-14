/** Formato de fechas y textos del Lookahead (funciones puras). */

import { formatoCorto, formatoDiaMes } from "@/lib/domain/asistentes/lookahead/fechas";
import type { Restriccion } from "@/lib/domain/asistentes/lookahead/tipos";

export const fechaOVacio = (f: string | null | undefined, vacio = "sin fecha") => (f ? formatoCorto(f) : vacio);

export function rangoSemana(lunes: string, domingo: string): string {
  return `${formatoDiaMes(lunes)} al ${formatoDiaMes(domingo)}`;
}

export function textoLiberacion(r: Pick<Restriccion, "fechaLiberacion" | "fechaVencida">): string {
  if (r.fechaLiberacion) return `Se libera el ${formatoCorto(r.fechaLiberacion)}`;
  if (r.fechaVencida) return `Compromiso vencido el ${formatoCorto(r.fechaVencida)}`;
  return "Sin fecha comprometida";
}

/** "hace 3 minutos" no se usa: el instante exacto, en hora de Chile. */
export function horaChile(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: "America/Santiago",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-CL")} ${n === 1 ? uno : varios}`;
