/**
 * POST /api/asistentes/reuniones/{reunionId}/agenda  { proyectoId }
 * Regenera la agenda automática (compromisos, restricciones, partidas atrasadas…)
 * conservando los temas que la persona agregó a mano. Determinista: sin IA.
 */
import { z } from "zod";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const POST = crearRutaAsistente({
  ...BASE_DATOS,
  esquemaBody: z.object({ proyectoId: z.string().min(1).max(128) }),
  async handler(ctx) {
    return { reunion: await (await servicioReuniones()).regenerarAgenda(ctxServicio(ctx), reunionIdDeUrl(ctx.req)) };
  },
});
