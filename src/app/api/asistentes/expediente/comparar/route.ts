/**
 * POST /api/asistentes/expediente/comparar
 * Body: { proyectoId, modo: "documentos", documentoIdA, documentoIdB, tema? }
 *    o  { proyectoId, modo: "tema", tema }
 *
 * Contradicciones entre dos documentos elegidos (completos o acotados a un
 * tema) o entre los documentos del expediente sobre un tema. Cada contradicción
 * cita AMBOS lados y el servidor verifica las dos citas. Consume 1 consulta
 * (no si ya está en caché ni si no hay nada que comparar).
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

const Id = z.string().min(1).max(100);
const Body = z.discriminatedUnion("modo", [
  z.object({
    proyectoId: z.string().min(1),
    modo: z.literal("documentos"),
    documentoIdA: Id,
    documentoIdB: Id,
    tema: z.string().max(1_000).nullish(),
  }),
  z.object({
    proyectoId: z.string().min(1),
    modo: z.literal("tema"),
    tema: z.string().min(1).max(1_000),
  }),
]);

export const POST = crearRutaAsistente({
  asistente: "expediente",
  permiso: "proyectos",
  esquemaBody: Body,
  consumoCuota: 0, // se consume en el servicio, justo antes de usar el modelo
  async handler({ body, proyectoId, uid, consumirCuotaExtra }) {
    let cuota: EstadoCuota | null = null;
    const o = { consumirCuota: async () => void (cuota = await consumirCuotaExtra(1)) };
    const servicio = await servicioExpediente();
    const r =
      body.modo === "documentos"
        ? await servicio.comparar(
            { proyectoId, uid, modo: "documentos", documentoIdA: body.documentoIdA, documentoIdB: body.documentoIdB, tema: body.tema },
            o,
          )
        : await servicio.comparar({ proyectoId, uid, modo: "tema", tema: body.tema }, o);
    return {
      mensajes: r.mensajes,
      desdeCache: r.desdeCache,
      cuota: cuota ? estadoCuotaParaJSON(cuota) : null,
      aviso: AVISO_IA,
    };
  },
});
