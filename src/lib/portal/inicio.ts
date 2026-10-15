/**
 * Lógica pura del inicio del Portal del Trabajador: qué marcas son de hoy, en
 * qué punto de la jornada va y cuántas cosas esperan su firma. Sin React ni red,
 * para poder probarla.
 */

import { aFecha, claveDia, hora } from "./fechas";

export type TipoMarca = "entrada" | "inicio_colacion" | "fin_colacion" | "salida";

export interface MarcaDTO {
  id: string;
  tipo: TipoMarca;
  /** Milisegundos (lo que entrega `/api/portal/asistencia`). */
  timestamp?: unknown;
  fechaISO?: unknown;
}

export const ETIQUETA_MARCA: Record<TipoMarca, string> = {
  entrada: "Entrada",
  inicio_colacion: "Inicio de colación",
  fin_colacion: "Fin de colación",
  salida: "Salida",
};

export interface MarcaHoy {
  id: string;
  tipo: TipoMarca;
  etiqueta: string;
  hora: string;
  instante: number;
}

/** Marcas del día de `ahora` (hora de Chile), de la más antigua a la más reciente. */
export function marcasDeHoy(marcajes: readonly MarcaDTO[], ahora: unknown = Date.now()): MarcaHoy[] {
  const hoy = claveDia(ahora);
  if (!hoy) return [];
  const salida: MarcaHoy[] = [];
  for (const m of marcajes) {
    if (!(m.tipo in ETIQUETA_MARCA)) continue;
    // El instante manda; `fechaISO` es solo respaldo si falta el timestamp.
    const d = aFecha(m.timestamp) ?? aFecha(m.fechaISO);
    if (!d || claveDia(d) !== hoy) continue;
    salida.push({ id: m.id, tipo: m.tipo, etiqueta: ETIQUETA_MARCA[m.tipo], hora: hora(d), instante: d.getTime() });
  }
  return salida.sort((a, b) => a.instante - b.instante);
}

export type EstadoJornada = "sin_marcas" | "en_jornada" | "en_colacion" | "terminada";

export function estadoJornada(marcas: readonly MarcaHoy[]): EstadoJornada {
  const ultima = marcas[marcas.length - 1];
  if (!ultima) return "sin_marcas";
  if (ultima.tipo === "salida") return "terminada";
  if (ultima.tipo === "inicio_colacion") return "en_colacion";
  return "en_jornada";
}

export const TEXTO_ESTADO_JORNADA: Record<EstadoJornada, string> = {
  sin_marcas: "Sin marcas",
  en_jornada: "En jornada",
  en_colacion: "En colación",
  terminada: "Jornada terminada",
};

export interface DocumentoFirmable {
  firmado?: boolean;
  firmadaEn?: unknown;
  estadoContrato?: string;
}

const estaFirmado = (d: DocumentoFirmable) => Boolean(d.firmado || d.firmadaEn);

/**
 * Cuántas cosas esperan la firma del trabajador: liquidaciones ya emitidas con
 * PDF, contratos que no son borrador y finiquitos.
 */
export function contarPorFirmar(entrada: {
  liquidaciones: readonly { firmadaEn?: unknown; tienePdf?: boolean }[];
  contratos: readonly DocumentoFirmable[];
  finiquitos: readonly DocumentoFirmable[];
}): { liquidaciones: number; documentos: number; total: number } {
  const liquidaciones = entrada.liquidaciones.filter((l) => !l.firmadaEn && l.tienePdf).length;
  const documentos =
    entrada.contratos.filter((c) => !estaFirmado(c) && c.estadoContrato !== "borrador").length +
    entrada.finiquitos.filter((f) => !estaFirmado(f)).length;
  return { liquidaciones, documentos, total: liquidaciones + documentos };
}

/** Solicitudes que RR.HH. aún no resuelve (el estado llega con mayúscula inicial). */
export function contarPendientes(solicitudes: readonly { estado?: string }[]): number {
  return solicitudes.filter((s) => (s.estado ?? "").trim().toLowerCase() === "pendiente").length;
}

/** «1 documento» / «3 documentos». */
export function pluralizar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}
