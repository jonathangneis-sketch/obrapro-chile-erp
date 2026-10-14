/**
 * /api/asistentes/lookahead
 *
 * GET  ?proyectoId=…&semanas=3..6
 *      Calcula el lookahead (motor determinista) con los datos reales de la
 *      obra. NO usa IA ni consume cuota; funciona con cualquier plan.
 *      Devuelve además el resumen guardado hoy para esa ventana, si existe.
 *
 * POST { proyectoId, semanas, regenerar? }
 *      Resumen ejecutivo OPCIONAL redactado por IA sobre el resultado que el
 *      servidor recalcula (nunca sobre cifras enviadas por el cliente). Consume
 *      1 consulta de IA; si el resumen guardado ya corresponde a las mismas
 *      entradas se reutiliza y la consulta se devuelve. Queda como borrador.
 *
 * Header: Authorization: Bearer <idToken>
 */

import { z } from "zod";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { devolverCuotaIA, estadoCuotaParaJSON } from "@/lib/ai/asistentes/cuota";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { crearRutaDeterminista } from "@/lib/services/asistentes/rutaDeterminista";
import {
  ASISTENTE_LOOKAHEAD,
  calcularLookaheadObra,
  crearRepositorioSnapshotsAdmin,
  guardarSnapshot,
  generarResumenIA,
  hashEntradasResumen,
  idSnapshot,
} from "@/lib/services/asistentes/lookaheadService";
import { normalizarSemanas } from "@/lib/domain/asistentes/lookahead/lookaheadEngine";

export const runtime = "nodejs";
export const maxDuration = 60;

export const GET = crearRutaDeterminista({
  asistente: ASISTENTE_LOOKAHEAD,
  permiso: "proyectos",
  soloLectura: true,
  rateLimit: { maxRequests: 30, windowMs: 60_000 },
  async handler({ req, organizationId, proyectoId }) {
    const semanas = normalizarSemanas(new URL(req.url).searchParams.get("semanas"));
    const calculado = await calcularLookaheadObra({ organizationId, proyectoId, semanas });
    let snapshot = null;
    try {
      const repo = await crearRepositorioSnapshotsAdmin();
      const s = await repo.leer(proyectoId, idSnapshot(calculado.resultado.hoy, calculado.resultado.semanasSolicitadas));
      snapshot = s ? { id: s.id, guardadoEn: s.guardadoEn, guardadoPor: s.guardadoPor, resumen: s.resumen } : null;
    } catch (err) {
      console.error("[lookahead] No se pudo leer el snapshot:", err);
    }
    return { ...calculado, snapshot, generadoEn: new Date().toISOString() };
  },
});

const EsquemaResumen = z.object({
  proyectoId: z.string().min(1),
  semanas: z.number().int().min(3).max(6),
  regenerar: z.boolean().optional(),
});

export const POST = crearRutaAsistente({
  asistente: ASISTENTE_LOOKAHEAD,
  permiso: "proyectos",
  esquemaBody: EsquemaResumen,
  consumoCuota: 1,
  async handler({ body, uid, organizationId, proyectoId, cuota, trazabilidadBase }) {
    const { resultado, advertenciasLectura } = await calcularLookaheadObra({ organizationId, proyectoId, semanas: body.semanas });
    const repo = await crearRepositorioSnapshotsAdmin();
    const previo = await repo.leer(proyectoId, idSnapshot(resultado.hoy, resultado.semanasSolicitadas));
    const hash = hashEntradasResumen(resultado);

    // Un resumen emitido es final: no se pisa con uno nuevo.
    if (previo?.resumen?.estado === "emitido") {
      await devolverCuotaIA({ organizationId, asistente: ASISTENTE_LOOKAHEAD, uid, cantidad: 1 });
      throw new ErrorAsistente("solicitud_invalida", "El resumen de hoy para esta ventana ya fue emitido y no se puede reemplazar.");
    }

    // Caché (principio 7): mismas entradas + mismo prompt → no se vuelve a pagar.
    const r = previo?.resumen;
    if (!body.regenerar && r && r.generadoConIA && r.trazabilidad?.entradasHash === hash) {
      await devolverCuotaIA({ organizationId, asistente: ASISTENTE_LOOKAHEAD, uid, cantidad: 1 });
      return { resultado, advertenciasLectura, resumen: r, desdeCache: true, cuota: null };
    }

    const generado = await generarResumenIA(resultado, trazabilidadBase());
    await guardarSnapshot(repo, { proyectoId, uid, resultado, resumen: generado.resumen });
    return { resultado, advertenciasLectura, resumen: generado.resumen, desdeCache: false, cuota: cuota ? estadoCuotaParaJSON(cuota) : null };
  },
});
