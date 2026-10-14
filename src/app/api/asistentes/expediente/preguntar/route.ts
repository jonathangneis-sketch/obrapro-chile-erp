/**
 * POST /api/asistentes/expediente/preguntar
 * Body: { proyectoId, pregunta, documentoIds? }
 *
 * Pregunta en lenguaje natural sobre el expediente de la obra:
 * expansión de consulta (el modelo ve solo la pregunta) → BM25 → páginas dentro
 * de un presupuesto → respuesta estructurada → verificación en el servidor de
 * TODAS las citas. Consume 1 consulta de la cuota mensual, salvo que la misma
 * pregunta sobre los mismos documentos ya esté en caché (no consume).
 *
 * Header: Authorization: Bearer <idToken>
 */

import { z } from "zod";
import {
  AVISO_IA,
  crearRutaAsistente,
  estadoCuotaParaJSON,
  type EstadoCuota,
} from "@/lib/ai/asistentes";
import { servicioExpediente } from "@/lib/services/asistentes/expedienteService";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  proyectoId: z.string().min(1),
  pregunta: z.string().min(1).max(4_000),
  documentoIds: z.array(z.string().min(1).max(100)).max(40).optional(),
});

export const POST = crearRutaAsistente({
  asistente: "expediente",
  permiso: "proyectos",
  esquemaBody: Body,
  // La cuota se consume dentro del servicio, justo antes de usar el modelo:
  // sin documentos o con un acierto de caché no se cobra nada.
  consumoCuota: 0,
  async handler({ body, proyectoId, uid, consumirCuotaExtra }) {
    let cuota: EstadoCuota | null = null;
    const r = await (await servicioExpediente()).preguntar(
      { proyectoId, uid, pregunta: body.pregunta, documentoIds: body.documentoIds },
      { consumirCuota: async () => void (cuota = await consumirCuotaExtra(1)) },
    );
    return {
      mensajes: r.mensajes,
      desdeCache: r.desdeCache,
      cuota: cuota ? estadoCuotaParaJSON(cuota) : null,
      aviso: AVISO_IA,
    };
  },
});
