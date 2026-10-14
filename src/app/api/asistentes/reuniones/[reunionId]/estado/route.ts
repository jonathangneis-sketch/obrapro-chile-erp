/**
 * POST /api/asistentes/reuniones/{reunionId}/estado
 *   { proyectoId, estado: "borrador"|"revisado"|"emitido", confirmarNoVerificadas?: boolean }
 *
 * borrador → revisado → emitido (emitido es final). Pasar a «revisado» exige
 * confirmar explícitamente si el acta tiene citas «No verificadas», y recién
 * entonces sus compromisos pasan al seguimiento y a la agenda de la próxima reunión.
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { CambioEstadoSchema, type CambioEstadoEntrada } from "@/lib/domain/asistentes/reuniones/entradas";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const POST = crearRutaAsistente<CambioEstadoEntrada>({
  ...BASE_DATOS,
  esquemaBody: CambioEstadoSchema,
  async handler(ctx) {
    const reunion = await (await servicioReuniones()).cambiarEstado(ctxServicio(ctx), reunionIdDeUrl(ctx.req), ctx.body.estado, {
      confirmarNoVerificadas: ctx.body.confirmarNoVerificadas,
    });
    return { reunion };
  },
});
