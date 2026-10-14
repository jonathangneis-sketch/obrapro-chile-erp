/**
 * POST /api/asistentes/reuniones/{reunionId}/acta/generar
 *   { proyectoId, reemplazar?: boolean, semana?: "AAAA-MM-DD" }
 *
 * Genera el acta estructurada (asistentes, acuerdos, compromisos, riesgos y
 * causas propuestas de incumplimiento) desde la transcripción. Es la ÚNICA ruta
 * del asistente que llama al modelo.
 *
 *  - Cuota: se consume UNA consulta solo si hay que llamar al modelo; con las
 *    mismas entradas se devuelve el acta ya generada (`desdeCache: true`) sin costo.
 *    Si el modelo falla, la cuota se devuelve (ver `crearRutaAsistente`).
 *  - Cada cita se verifica en el servidor contra los segmentos de la transcripción.
 *  - El PPC no sale del modelo: lo calcula el código; el modelo solo propone causas.
 *  - El acta queda en `borrador`; una persona la edita y la marca como revisada.
 */
import { z } from "zod";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { esFechaISO } from "@/lib/domain/asistentes/reuniones/fechas";
import { ctxServicio, reunionIdDeUrl, servicioReuniones, SLUG_IA } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";
export const maxDuration = 60;

const Cuerpo = z.object({
  proyectoId: z.string().min(1).max(128),
  reemplazar: z.boolean().optional(),
  semana: z.string().refine(esFechaISO, "Fecha inválida (use AAAA-MM-DD).").optional(),
});

export const POST = crearRutaAsistente({
  asistente: SLUG_IA,
  permiso: "proyectos",
  // La cuota la consume el handler, solo si de verdad llama al modelo.
  consumoCuota: 0,
  esquemaBody: Cuerpo,
  async handler(ctx) {
    const { reemplazar, semana } = ctx.body;
    return (await servicioReuniones()).generarActa(ctxServicio(ctx), reunionIdDeUrl(ctx.req), {
      reemplazar,
      semana,
      consumirCuota: () => ctx.consumirCuotaExtra(1),
    });
  },
});
