/**
 * Validación del identificador de un documento del expediente que llega en la
 * URL. Los documentos se crean con `crypto.randomUUID()`, así que basta con
 * letras, dígitos, guion y guion bajo. Se rechaza todo lo demás (barras, `..`,
 * rutas como `x/paginas/1`) ANTES de tocar el repositorio: un identificador con
 * separadores podría apuntar a otro documento o subcolección de la misma obra,
 * o romper la ruta de Firestore con un error 500. Mismo patrón que ya usan las
 * rutas de reuniones (`reunionesRutas.ts`).
 */

import { ErrorAsistente } from "@/lib/ai/asistentes";

const ID_DOCUMENTO = /^[A-Za-z0-9_-]{1,160}$/;

export function validarDocId(docId: unknown): string {
  if (typeof docId !== "string" || !ID_DOCUMENTO.test(docId)) {
    throw new ErrorAsistente("solicitud_invalida", "Identificador de documento inválido.");
  }
  return docId;
}
