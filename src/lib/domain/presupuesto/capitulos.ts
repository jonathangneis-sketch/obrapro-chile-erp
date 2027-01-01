/**
 * Orden y nombre de los capítulos de un presupuesto.
 *
 * El código de partida («2.1.1.3») manda: se ordena por números, no por texto
 * (por texto, «10.1» sale antes que «2.1»), y el capítulo es su primer tramo.
 *
 * El nombre del capítulo sale del propio presupuesto. Los nombres NCh 1156 solo
 * valen para partidas creadas dentro de ObraPro: un presupuesto importado trae
 * su propia numeración y ponerle esos nombres lo rotula mal (las excavaciones
 * «2.1» aparecían como «Terminaciones»).
 */
import { nombreCapituloNCh } from "@/lib/data/apuData";

export function compararCodigos(a: string | undefined, b: string | undefined): number {
  return (a ?? "").localeCompare(b ?? "", "es", { numeric: true });
}

/** Copia ordenada por código de partida. */
export function ordenarPorCodigo<T extends { codigo?: string }>(partidas: readonly T[]): T[] {
  return [...partidas].sort((a, b) => compararCodigos(a.codigo, b.codigo));
}

/** Primer tramo del código. «CUB» agrupa las de cubicación y «O» las sin código. */
export function claveCapitulo(codigo: string | undefined): string {
  const primero = (codigo ?? "").trim().split(".")[0].trim();
  if (!primero) return "O";
  return primero.startsWith("CUB") ? "CUB" : primero;
}

export interface PartidaDeCapitulo {
  codigo?: string;
  capituloNombre?: string;
  creadoPorImportacion?: boolean;
}

/** Nombre a mostrar para el capítulo `cap`, según las partidas que contiene. */
export function nombreDeCapitulo(cap: string, partidas: readonly PartidaDeCapitulo[]): string {
  if (cap === "CUB") return "Partidas de Cubicación";
  if (cap === "O") return "Sin clasificar";
  const propias = partidas.filter((p) => claveCapitulo(p.codigo) === cap);
  const delArchivo = propias.find((p) => p.capituloNombre?.trim())?.capituloNombre?.trim();
  if (delArchivo) return delArchivo;
  if (propias.some((p) => p.creadoPorImportacion)) return `Capítulo ${cap}`;
  return nombreCapituloNCh(cap) ?? `Capítulo ${cap}`;
}
