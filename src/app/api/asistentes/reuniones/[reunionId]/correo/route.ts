/**
 * GET /api/asistentes/reuniones/{reunionId}/correo?proyectoId=…
 *
 * Borrador del correo de seguimiento: { asunto, cuerpo, destinatariosSugeridos }.
 * Lo arma el código desde el acta (sin IA, sin cuota). NO envía nada: la
 * persona lo revisa, lo copia o lo envía con `…/correo/enviar` tras confirmar.
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const GET = crearRutaAsistente({
  ...BASE_DATOS,
  soloLectura: true,
  async handler(ctx) {
    return (await servicioReuniones()).borradorCorreo(ctxServicio(ctx), reunionIdDeUrl(ctx.req));
  },
});
