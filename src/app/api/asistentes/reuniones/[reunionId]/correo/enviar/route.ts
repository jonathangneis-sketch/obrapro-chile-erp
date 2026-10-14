/**
 * POST /api/asistentes/reuniones/{reunionId}/correo/enviar
 *   { proyectoId, destinatarios: string[], asunto, cuerpo, confirmado: true }
 *
 * Envía el correo de seguimiento SOLO tras la confirmación explícita de la
 * persona (`confirmado` debe ser exactamente `true`) y con el acta ya revisada.
 * El texto enviado es el que la persona dejó en pantalla, no uno regenerado.
 * Si el proveedor de correo no está configurado responde 503 y NO registra un
 * envío que no ocurrió.
 */
import { NextResponse } from "next/server";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { CorreoEnviarSchema } from "@/lib/domain/asistentes/reuniones/entradas";
import { enviarCorreoReunion } from "@/lib/services/asistentes/reunionesCorreo";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const POST = crearRutaAsistente({
  ...BASE_DATOS,
  // Un envío por usuario cada pocos segundos es más que suficiente.
  rateLimit: { maxRequests: 10, windowMs: 60_000 },
  esquemaBody: CorreoEnviarSchema,
  async handler(ctx) {
    const { destinatarios, asunto, cuerpo, confirmado } = ctx.body;
    const { reunion, envio } = await (await servicioReuniones()).enviarCorreo(
      ctxServicio(ctx),
      reunionIdDeUrl(ctx.req),
      { destinatarios, asunto, cuerpo, confirmado },
      enviarCorreoReunion,
    );
    if (!envio.ok) {
      return NextResponse.json({ error: envio.error ?? "No se pudo enviar el correo.", codigo: "error_interno" }, { status: 503 });
    }
    return { ok: true, reunion };
  },
});
