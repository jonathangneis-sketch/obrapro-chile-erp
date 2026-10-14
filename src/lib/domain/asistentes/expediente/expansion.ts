/**
 * ObraPro Chile — Expansión asistida de la consulta (pura).
 *
 * La recuperación es léxica (BM25): si el usuario escribe «radier» y la
 * especificación dice «losa de hormigón sobre terreno», no hay coincidencia.
 * Para cerrar esa brecha, ANTES de buscar se le pide al modelo sinónimos y
 * términos afines de la construcción chilena. El modelo ve SOLO la pregunta
 * (jamás texto de los documentos); el código limpia lo que devuelve y lo usa
 * como `terminosExtra` del BM25 (pesan menos que la consulta original). Los
 * términos se usan para BUSCAR, nunca como contenido citable.
 */

import { z } from "zod";
import { normalizarTexto } from "@/lib/ai/asistentes/citas";
import { terminos } from "@/lib/ai/asistentes/recuperacion";

export const MAX_TERMINOS_EXPANSION = 12;
const MAX_PALABRAS_POR_TERMINO = 4;
const MAX_CHARS_TERMINO = 40;

export const ExpansionSchema = z.object({
  terminos: z
    .array(z.string())
    .max(30)
    .describe(
      "Sinónimos y términos técnicos afines (construcción chilena) que podrían aparecer en una especificación, plano, memoria o norma en lugar de las palabras de la pregunta. Cada uno de 1 a 4 palabras, sin frases.",
    ),
});
export type Expansion = z.infer<typeof ExpansionSchema>;

export const INSTRUCCIONES_EXPANSION = [
  "TAREA: expansión de consulta para un buscador de texto.",
  "Recibirás una pregunta sobre el expediente técnico de una obra en Chile. NO tienes los documentos y no debes responder la pregunta.",
  "Devuelve en 'terminos' hasta 12 sinónimos o términos técnicos afines que un documento chileno podría usar en lugar de las palabras de la pregunta (ej.: 'radier' → 'losa sobre terreno', 'hormigon pobre', 'emplantillado'; 'ITO' → 'inspeccion tecnica de obra'; 'RNE' → 'reglamento nacional de edificaciones'; 'NCh' → 'norma chilena').",
  "Incluye abreviaturas y su forma extendida, números de normas relacionadas (NCh, OGUC, RIC, RIDAA) solo si estás seguro de que existen, y variantes con y sin tilde.",
  "Cada término: 1 a 4 palabras, sin signos de puntuación ni oraciones. No repitas las palabras de la pregunta. No inventes normas.",
].join("\n");

/**
 * Limpia los términos que propuso el modelo: solo letras/dígitos/espacios y
 * guiones, de 1 a 4 palabras, sin duplicados, sin los que ya están en la
 * pregunta ni los que se reducen a puras palabras vacías.
 */
export function limpiarTerminosExpansion(
  propuestos: readonly string[],
  consulta: string,
  max = MAX_TERMINOS_EXPANSION,
): string[] {
  const enConsulta = new Set(terminos(consulta));
  const vistos = new Set<string>();
  const salida: string[] = [];
  for (const crudo of propuestos) {
    if (typeof crudo !== "string") continue;
    // El filtro de caracteres va sobre el texto CRUDO: normalizar borra la puntuación.
    if (!/^[\p{L}\p{N} .\-]+$/u.test(crudo)) continue;
    const t = normalizarTexto(crudo);
    if (t.length < 3 || t.length > MAX_CHARS_TERMINO) continue;
    if (t.split(" ").length > MAX_PALABRAS_POR_TERMINO) continue;
    if (vistos.has(t)) continue;
    const ts = terminos(t);
    if (ts.length === 0) continue;
    if (ts.every((x) => enConsulta.has(x))) continue;
    vistos.add(t);
    salida.push(t);
    if (salida.length >= max) break;
  }
  return salida;
}

/** Cuántos términos significativos tiene una pregunta. */
export function cantidadTerminos(texto: string): number {
  return new Set(terminos(texto)).size;
}

/**
 * Consulta efectiva de recuperación. Una repregunta corta («¿y en el plano?»)
 * no tiene términos propios suficientes: se le suma la pregunta anterior del
 * usuario. Una pregunta con contenido propio no se mezcla con el historial.
 */
export function consultaDeRecuperacion(
  pregunta: string,
  preguntaAnterior: string | null,
  minimoTerminos = 3,
): string {
  if (preguntaAnterior && cantidadTerminos(pregunta) < minimoTerminos) {
    return `${preguntaAnterior} ${pregunta}`;
  }
  return pregunta;
}
