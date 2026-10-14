/**
 * POST /api/asistentes/lookahead/snapshot
 * { proyectoId, semanas, resumen?: { texto, accionesSugeridas, estado } }
 *
 * Guarda el snapshot del día (`proyectos/{id}/asistente_lookahead/{fecha}_{N}s`,
 * escritura solo servidor) con el resultado recalculado por el servidor y,
 * si se envía, la edición del resumen (borrador → revisado → emitido). No usa
 * IA ni cuota.
 */

import { z } from "zod";
import { ErrorAsistente, ESTADOS_ASISTENTE } from "@/lib/ai/asistentes/tipos";
import { crearRutaDeterminista } from "@/lib/services/asistentes/rutaDeterminista";
import {
  ASISTENTE_LOOKAHEAD,
  ErrorTransicionResumen,
  aplicarEdicionResumen,
  calcularLookaheadObra,
  crearRepositorioSnapshotsAdmin,
  guardarSnapshot,
  idSnapshot,
} from "@/lib/services/asistentes/lookaheadService";

export const runtime = "nodejs";
export const maxDuration = 30;

const Esquema = z.object({
  proyectoId: z.string().min(1),
  semanas: z.number().int().min(3).max(6),
  resumen: z
    .object({
      texto: z.string().max(6000),
      accionesSugeridas: z.array(z.string().max(500)).max(10),
      estado: z.enum(ESTADOS_ASISTENTE),
    })
    .optional(),
});

export const POST = crearRutaDeterminista({
  asistente: `${ASISTENTE_LOOKAHEAD}-snapshot`,
  permiso: "proyectos",
  esquemaBody: Esquema,
  async handler({ body, uid, organizationId, proyectoId }) {
    const { resultado } = await calcularLookaheadObra({ organizationId, proyectoId, semanas: body.semanas });
    const repo = await crearRepositorioSnapshotsAdmin();
    const previo = await repo.leer(proyectoId, idSnapshot(resultado.hoy, resultado.semanasSolicitadas));
    let resumen = previo?.resumen ?? null;
    if (body.resumen) {
      try {
        resumen = aplicarEdicionResumen(resumen, body.resumen, uid, new Date());
      } catch (err) {
        if (err instanceof ErrorTransicionResumen) {
          throw new ErrorAsistente("solicitud_invalida", "Ese cambio de estado no es válido: un resumen emitido no se puede modificar y se emite solo después de revisarlo.");
        }
        throw err;
      }
    }
    const snapshot = await guardarSnapshot(repo, { proyectoId, uid, resultado, resumen });
    return { id: snapshot.id, guardadoEn: snapshot.guardadoEn, resumen: snapshot.resumen };
  },
});
