/**
 * Revisor de contratos — análisis con IA.
 *
 *   POST { proyectoId, revisionId, forzar? }
 *
 * Consume UNA consulta de la cuota mensual por solicitud (antes del handler,
 * así dos clics simultáneos no pasan el tope). Se devuelve si el resultado sale
 * de la caché (mismos documentos + misma versión de prompt), si falla una
 * validación previa o si el modelo no responde: nadie paga por no recibir nada.
 *
 * El modelo extrae y clasifica; TODAS las citas se verifican aquí contra el
 * texto guardado de cada página (las no verificadas se conservan marcadas) y
 * el impacto de las penalidades lo calcula el código. El resultado queda como
 * «borrador» en `proyectos/{id}/asistente_contratos`.
 */
import { z } from "zod";
import { devolverCuotaIA, estadoCuotaParaJSON } from "@/lib/ai/asistentes/cuota";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { analizarRevision, idSeguro } from "@/lib/services/asistentes/revisorContratosService";

export const runtime = "nodejs";
export const maxDuration = 300;

const Esquema = z.object({
  proyectoId: z.string().min(1),
  revisionId: z.string().min(1),
  forzar: z.boolean().optional(),
});

export const POST = crearRutaAsistente({
  asistente: "revisor-contratos",
  permiso: "proyectos",
  esquemaBody: Esquema,
  rateLimit: { maxRequests: 6, windowMs: 60_000 },
  async handler({ body, proyectoId, uid, organizationId, cuota }) {
    const revisionId = idSeguro(body.revisionId, "revisionId");
    const { revision, desdeCache } = await analizarRevision(
      {
        reembolsarCuota: () =>
          devolverCuotaIA({ organizationId, asistente: "revisor-contratos", uid, cantidad: 1, mes: cuota?.mes }),
      },
      { proyectoId, revisionId, uid, forzar: body.forzar === true },
    );
    return {
      revision,
      desdeCache,
      // Si salió de la caché, la consulta se devolvió: el contador visible baja en uno.
      cuota: cuota ? estadoCuotaParaJSON(desdeCache ? { ...cuota, usado: Math.max(cuota.usado - 1, 0), restante: cuota.restante + 1 } : cuota) : null,
    };
  },
});
