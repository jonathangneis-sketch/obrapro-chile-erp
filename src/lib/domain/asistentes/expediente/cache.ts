/**
 * ObraPro Chile — Clave de caché de respuestas (pura).
 *
 * «Hash + consulta» (principio 7): la clave cambia si cambia CUALQUIERA de
 * los insumos que podrían alterar la respuesta, de modo que un acierto de
 * caché es siempre equivalente a volver a preguntar:
 *  - los documentos consultados (id + SHA-256 de cada archivo),
 *  - la consulta normalizada y el historial que influyó,
 *  - el modo, el presupuesto de contexto y la versión del prompt.
 * Al subir o borrar un documento el conjunto cambia y la caché anterior deja
 * de usarse sola.
 */

import { normalizarTexto } from "@/lib/ai/asistentes/citas";
import { hashContenido } from "@/lib/ai/asistentes/documentos";

export interface InsumosCache {
  modo: "pregunta" | "comparar";
  consulta: string;
  documentos: ReadonlyArray<{ id: string; hash: string }>;
  /** Cualquier otro insumo (historial, ids A/B, filtros). */
  extra?: string;
  presupuestoChars: number;
  versionPrompt: string;
}

export function claveCacheExpediente(i: InsumosCache): string {
  const docs = [...i.documentos]
    .map((d) => `${d.id}:${d.hash}`)
    .sort()
    .join(",");
  return hashContenido(
    JSON.stringify([i.modo, normalizarTexto(i.consulta), docs, i.extra ?? "", i.presupuestoChars]),
    i.versionPrompt,
  );
}

/** Vigencia de una entrada de caché. */
export const DIAS_VIGENCIA_CACHE = 30;
