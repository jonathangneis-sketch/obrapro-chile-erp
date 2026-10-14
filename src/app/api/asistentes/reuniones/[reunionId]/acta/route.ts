/**
 * PUT /api/asistentes/reuniones/{reunionId}/acta   { proyectoId, …acta }
 *
 * Guarda el acta tal como la dejó la persona. El servidor RE-VERIFICA todas las
 * citas contra la transcripción guardada (el cliente no puede declarar una cita
 * «verificada») y devuelve la reunión. Editar un acta revisada la devuelve a
 * borrador; un acta emitida no se edita. No consume cuota.
 */
import { z } from "zod";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ActaEdicionSchema } from "@/lib/domain/asistentes/reuniones/acta";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

const Cuerpo = ActaEdicionSchema.extend({ proyectoId: z.string().min(1).max(128) });

export const PUT = crearRutaAsistente({
  ...BASE_DATOS,
  esquemaBody: Cuerpo,
  async handler(ctx) {
    const { proyectoId: _p, ...acta } = ctx.body;
    void _p;
    return { reunion: await (await servicioReuniones()).guardarActa(ctxServicio(ctx), reunionIdDeUrl(ctx.req), acta) };
  },
});
