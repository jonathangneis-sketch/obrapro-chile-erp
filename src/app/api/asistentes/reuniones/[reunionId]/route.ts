/**
 * Detalle, edición y borrado de una reunión.
 *
 *   GET    /api/asistentes/reuniones/{reunionId}?proyectoId=…  → { reunion, segmentos, compromisos }
 *   PATCH  /api/asistentes/reuniones/{reunionId}               → { reunion }  (datos, asistentes, agenda manual)
 *   DELETE /api/asistentes/reuniones/{reunionId}?proyectoId=…  → { ok } (solo en borrador)
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ReunionEditarSchema, type ReunionEditar } from "@/lib/domain/asistentes/reuniones/entradas";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const GET = crearRutaAsistente({
  ...BASE_DATOS,
  soloLectura: true,
  async handler(ctx) {
    return (await servicioReuniones()).detalle(ctxServicio(ctx), reunionIdDeUrl(ctx.req));
  },
});

export const PATCH = crearRutaAsistente<ReunionEditar>({
  ...BASE_DATOS,
  esquemaBody: ReunionEditarSchema,
  async handler(ctx) {
    return { reunion: await (await servicioReuniones()).editar(ctxServicio(ctx), reunionIdDeUrl(ctx.req), ctx.body) };
  },
});

export const DELETE = crearRutaAsistente({
  ...BASE_DATOS,
  async handler(ctx) {
    await (await servicioReuniones()).eliminar(ctxServicio(ctx), reunionIdDeUrl(ctx.req));
    return { ok: true };
  },
});
