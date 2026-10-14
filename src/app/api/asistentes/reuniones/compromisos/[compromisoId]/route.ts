/**
 * Un compromiso.
 *   PATCH  /api/asistentes/reuniones/compromisos/{id}  { proyectoId, descripcion?, responsable?, fechaCompromiso?, nota?, estado?: "abierto"|"cumplido" }
 *   DELETE /api/asistentes/reuniones/compromisos/{id}?proyectoId=…   (solo los creados a mano)
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { CompromisoEditarSchema, type CompromisoEditarEntrada } from "@/lib/domain/asistentes/reuniones/entradas";
import { BASE_DATOS, compromisoIdDeUrl, ctxServicio, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const PATCH = crearRutaAsistente<CompromisoEditarEntrada>({
  ...BASE_DATOS,
  esquemaBody: CompromisoEditarSchema,
  async handler(ctx) {
    return { compromiso: await (await servicioReuniones()).editarCompromiso(ctxServicio(ctx), compromisoIdDeUrl(ctx.req), ctx.body) };
  },
});

export const DELETE = crearRutaAsistente({
  ...BASE_DATOS,
  async handler(ctx) {
    await (await servicioReuniones()).eliminarCompromiso(ctxServicio(ctx), compromisoIdDeUrl(ctx.req));
    return { ok: true };
  },
});
