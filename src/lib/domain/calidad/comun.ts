/** Ayudas compartidas por los registros de calidad en terreno (hormigones y protocolos). */

/** Partida del presupuesto a la que se asocia un registro (copia legible para verla sin señal). */
export interface PartidaAsociada {
  partidaId?: string;
  partidaCodigo?: string;
  partidaNombre?: string;
}

/** Campos comunes de todo documento de calidad en terreno. */
export interface RegistroCalidadBase extends PartidaAsociada {
  id: string;
  proyectoId: string;
  organizationId: string;
  creadoPor: string;
  creadoEn: string; // ISO
  actualizadoEn: string; // ISO
  /** NC creadas desde una probeta o un punto: { idDelItem: "NC-003" }. */
  noConformidades?: Record<string, string>;
  /** Solo en pantalla: el cambio aún no llega al servidor. Nunca se guarda. */
  pendienteDeEnviar?: boolean;
}

export class ErrorCalidad extends Error {}

export const limpiar = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
export const opcional = (v: unknown): string | undefined => limpiar(v) || undefined;

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
export function esFechaISO(v: unknown): v is string {
  const m = typeof v === "string" ? FECHA.exec(v) : null;
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === v;
}

/**
 * Medida escrita en terreno («7,5» o «7.5»). El punto es SIEMPRE decimal: son
 * m³ de un camión, centímetros o MPa, nunca miles. Devuelve null si no es un
 * número limpio (no adivina con «7,5 aprox»).
 */
export function leerMedida(texto: unknown): number | null {
  const t = limpiar(texto);
  return /^\d+(?:[.,]\d+)?$/.test(t) ? Number(t.replace(",", ".")) : null;
}

/** Número guardado → texto del formulario, con coma decimal. */
export const textoMedida = (n: number | undefined): string => (n === undefined ? "" : String(n).replace(".", ","));

export function etiquetaPartida(p: PartidaAsociada): string {
  return [p.partidaCodigo, p.partidaNombre].filter(Boolean).join(" · ") || "Sin partida";
}

/** Texto para el campo «Partida o sector» de una no conformidad. */
export function lugarDelRegistro(r: PartidaAsociada & { ubicacion: string }): string {
  return r.partidaId ? `${etiquetaPartida(r)} · ${r.ubicacion}` : r.ubicacion;
}
