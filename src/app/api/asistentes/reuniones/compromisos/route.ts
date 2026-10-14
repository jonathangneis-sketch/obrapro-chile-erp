/**
 * Compromisos de la obra (seguimiento entre reuniones).
 *
 *   GET  /api/asistentes/reuniones/compromisos?proyectoId=…[&reunionId=…][&estado=abierto|cumplido|vencido]
 *        → { compromisos, resumen }   `vencido` se calcula por fecha, no se guarda.
 *   POST /api/asistentes/reuniones/compromisos  { proyectoId, descripcion, responsable, fechaCompromiso?, reunionId?, nota? }
 *        → { compromiso }  (compromiso manual; los del acta nacen al revisar el acta)
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { CompromisoCrearSchema, type CompromisoCrearEntrada } from "@/lib/domain/asistentes/reuniones/entradas";
import { BASE_DATOS, ctxServicio, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const GET = crearRutaAsistente({
  ...BASE_DATOS,
  soloLectura: true,
  async handler(ctx) {
    const q = new URL(ctx.req.url).searchParams;
    const estado = q.get("estado");
    if (estado !== null && !["abierto", "cumplido", "vencido"].includes(estado)) {
      throw new ErrorAsistente("solicitud_invalida", "Estado inválido.");
    }
    const reunionId = q.get("reunionId") ?? undefined;
    if (reunionId !== undefined && !/^[A-Za-z0-9_-]{1,160}$/.test(reunionId)) {
      throw new ErrorAsistente("solicitud_invalida", "Identificador de reunión inválido.");
    }
    return (await servicioReuniones()).listarCompromisos(ctxServicio(ctx), {
      reunionId,
      estado: (estado as "abierto" | "cumplido" | "vencido" | null) ?? undefined,
    });
  },
});

export const POST = crearRutaAsistente<CompromisoCrearEntrada>({
  ...BASE_DATOS,
  esquemaBody: CompromisoCrearSchema,
  async handler(ctx) {
    return { compromiso: await (await servicioReuniones()).crearCompromiso(ctxServicio(ctx), ctx.body) };
  },
});
