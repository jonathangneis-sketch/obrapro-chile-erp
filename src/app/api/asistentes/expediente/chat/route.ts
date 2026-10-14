/**
 * Conversación (historial corto) del usuario en esta obra.
 *
 *   GET    /api/asistentes/expediente/chat?proyectoId=…   → { mensajes }
 *   DELETE /api/asistentes/expediente/chat?proyectoId=…   → borra la conversación
 *
 * Es una conversación por persona y obra; el historial guarda solo los últimos
 * mensajes. No usa el modelo.
 */

import { crearRutaAsistente } from "@/lib/ai/asistentes";
import { servicioExpediente } from "@/lib/services/asistentes/expedienteService";

export const runtime = "nodejs";

export const GET = crearRutaAsistente({
  asistente: "expediente-chat",
  permiso: "proyectos",
  soloLectura: true,
  consumoCuota: 0,
  rateLimit: { maxRequests: 120, windowMs: 60_000 },
  async handler({ proyectoId, uid }) {
    const chat = await (await servicioExpediente()).leerChat(proyectoId, uid);
    return { mensajes: chat.mensajes, actualizadoEn: chat.actualizadoEn };
  },
});

export const DELETE = crearRutaAsistente({
  asistente: "expediente-chat",
  permiso: "proyectos",
  consumoCuota: 0,
  rateLimit: { maxRequests: 30, windowMs: 60_000 },
  async handler({ proyectoId, uid }) {
    await (await servicioExpediente()).borrarChat(proyectoId, uid);
    return { ok: true };
  },
});
