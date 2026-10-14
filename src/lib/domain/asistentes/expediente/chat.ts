/**
 * ObraPro Chile — Historial corto de la conversación (puro).
 *
 * Una conversación por persona y obra (`asistente_expediente_chats/{uid}`),
 * limitada a los últimos mensajes. El historial se le pasa al modelo SOLO como
 * contexto de la pregunta (qué se preguntó y qué afirmó antes); las citas se
 * verifican siempre contra las páginas que se recuperan para la pregunta
 * actual, nunca contra el historial.
 */

import type { MensajeChat } from "./tipos";

/** Cantidad de mensajes que viajan al modelo (pregunta + respuesta = 2). */
export const MENSAJES_HISTORIAL_PARA_MODELO = 4;
const MAX_CHARS_POR_MENSAJE_HISTORIAL = 600;
/** Tope de bytes aproximados del documento de chat (Firestore: 1 MiB). */
export const MAX_BYTES_CHAT = 700 * 1024;

/** Deja los últimos `max` mensajes y, si el chat pesa demasiado, suelta los más viejos. */
export function recortarChat(mensajes: readonly MensajeChat[], max: number): MensajeChat[] {
  let salida = mensajes.slice(-Math.max(1, max));
  while (salida.length > 2 && JSON.stringify(salida).length > MAX_BYTES_CHAT) {
    salida = salida.slice(1);
  }
  // Nunca empezar por una respuesta huérfana de su pregunta.
  while (salida.length > 0 && salida[0].rol === "asistente") salida = salida.slice(1);
  return salida;
}

function resumirMensaje(m: MensajeChat): string {
  const corto = (t: string) =>
    t.length > MAX_CHARS_POR_MENSAJE_HISTORIAL ? `${t.slice(0, MAX_CHARS_POR_MENSAJE_HISTORIAL)}…` : t;
  if (m.rol === "usuario") return `Usuario: ${corto(m.texto)}`;
  if (m.tipo === "respuesta") {
    const af = m.respuesta.afirmaciones.map((a) => a.texto).join(" ");
    const no = m.respuesta.noEncontrado.join(" ");
    return `Asistente: ${corto([af, no && `(No encontrado: ${no})`].filter(Boolean).join(" ") || "(sin hallazgos)")}`;
  }
  const temas = m.comparacion.contradicciones.map((c) => c.tema).join("; ");
  return `Asistente (comparación): ${corto(temas || "sin contradicciones halladas")}`;
}

/**
 * Texto del historial reciente para el prompt (o `null` si no hay). Va como
 * DATO envuelto, no como instrucciones.
 */
export function historialParaModelo(mensajes: readonly MensajeChat[]): string | null {
  const ultimos = mensajes.slice(-MENSAJES_HISTORIAL_PARA_MODELO);
  if (ultimos.length === 0) return null;
  return ultimos.map(resumirMensaje).join("\n");
}

/** Última pregunta del usuario (para completar repreguntas cortas). */
export function ultimaPregunta(mensajes: readonly MensajeChat[]): string | null {
  for (let i = mensajes.length - 1; i >= 0; i--) {
    const m = mensajes[i];
    if (m.rol === "usuario" && m.tipo === "pregunta") return m.texto;
  }
  return null;
}
