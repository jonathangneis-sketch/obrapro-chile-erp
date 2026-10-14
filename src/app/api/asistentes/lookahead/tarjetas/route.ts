/**
 * POST /api/asistentes/lookahead/tarjetas
 * { proyectoId, semanas, seleccion: [{ actividadId, restriccionId }] }
 *
 * Convierte restricciones del lookahead en tarjetas del Plan semanal. Acción
 * EXPLÍCITA del usuario. El servidor recalcula el lookahead y solo crea
 * tarjetas para restricciones que existen hoy (ids determinísticos: repetir la
 * llamada no duplica). No usa IA ni cuota.
 */

import { z } from "zod";
import { crearRutaDeterminista } from "@/lib/services/asistentes/rutaDeterminista";
import {
  ASISTENTE_LOOKAHEAD,
  MAX_TARJETAS_POR_SOLICITUD,
  calcularLookaheadObra,
  crearEscritorPlanSemanalAdmin,
  crearTarjetasDesdeRestricciones,
} from "@/lib/services/asistentes/lookaheadService";

export const runtime = "nodejs";
export const maxDuration = 30;

const Esquema = z.object({
  proyectoId: z.string().min(1),
  semanas: z.number().int().min(3).max(6),
  seleccion: z
    .array(z.object({ actividadId: z.string().min(1).max(200), restriccionId: z.string().min(1).max(500) }))
    .min(1)
    .max(MAX_TARJETAS_POR_SOLICITUD),
});

export const POST = crearRutaDeterminista({
  asistente: `${ASISTENTE_LOOKAHEAD}-tarjetas`,
  permiso: "proyectos",
  esquemaBody: Esquema,
  async handler({ body, organizationId, proyectoId }) {
    const { resultado } = await calcularLookaheadObra({ organizationId, proyectoId, semanas: body.semanas });
    const escritor = await crearEscritorPlanSemanalAdmin();
    return crearTarjetasDesdeRestricciones(escritor, { proyectoId, resultado, seleccion: body.seleccion });
  },
});
