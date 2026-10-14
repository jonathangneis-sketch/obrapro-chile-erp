/**
 * Asistente «Secretario de reuniones» — lista y creación de reuniones.
 *
 *   GET  /api/asistentes/reuniones?proyectoId=…   → { reuniones: ResumenReunion[], compromisos }
 *   POST /api/asistentes/reuniones                → Reunion (borrador, con agenda automática)
 *
 * No consume cuota (no llama al modelo). Header: Authorization: Bearer <idToken>.
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ReunionCrearSchema, type ReunionCrear } from "@/lib/domain/asistentes/reuniones/entradas";
import { BASE_DATOS, ctxServicio, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const GET = crearRutaAsistente({
  ...BASE_DATOS,
  soloLectura: true,
  async handler(ctx) {
    return (await servicioReuniones()).listar(ctxServicio(ctx));
  },
});

export const POST = crearRutaAsistente<ReunionCrear>({
  ...BASE_DATOS,
  esquemaBody: ReunionCrearSchema,
  async handler(ctx) {
    return { reunion: await (await servicioReuniones()).crear(ctxServicio(ctx), ctx.body) };
  },
});
