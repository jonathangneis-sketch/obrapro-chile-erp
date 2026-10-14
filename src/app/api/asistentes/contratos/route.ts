/**
 * Revisor de contratos — revisiones del proyecto.
 *
 *   GET    ?proyectoId=…[&revisionId=…]   lista, o una revisión completa
 *   POST   { proyectoId, titulo }          crea una revisión en borrador
 *   PATCH  { proyectoId, revisionId, accion, … }  edita riesgo / conflicto / estado / título
 *   DELETE ?proyectoId=…&revisionId=…      elimina la revisión y sus páginas
 *
 * Todo pasa por `crearRutaAsistente` (sesión, rol, pertenencia del proyecto a
 * la organización, plan con IA, rate limit). Ninguna de estas rutas llama al
 * modelo, así que no consumen cuota. Persistencia: SOLO
 * `proyectos/{id}/asistente_contratos` (Admin SDK).
 *
 * Los rate limits van en slugs distintos al de `analizar`: comparten contador
 * por slug, y un listado no debe agotar el cupo de análisis.
 */
import { z } from "zod";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ESTADOS_ASISTENTE } from "@/lib/ai/asistentes/tipos";
import { ESTADOS_RIESGO } from "@/lib/domain/asistentes/contratos/constantes";
import { CambiosRiesgoSchema } from "@/lib/domain/asistentes/contratos/edicion";
import {
  cambiarEstadoRevision,
  crearRevision,
  editarConflicto,
  editarRiesgo,
  eliminarRevision,
  idSeguro,
  listarRevisiones,
  obtenerRevision,
  renombrarRevision,
} from "@/lib/services/asistentes/revisorContratosService";

export const runtime = "nodejs";

const LECTURA = { maxRequests: 120, windowMs: 60_000 } as const;
const EDICION = { maxRequests: 60, windowMs: 60_000 } as const;

export const GET = crearRutaAsistente({
  asistente: "revisor-contratos-lectura",
  permiso: "proyectos",
  soloLectura: true,
  consumoCuota: 0,
  rateLimit: LECTURA,
  async handler({ req, proyectoId }) {
    const revisionId = new URL(req.url).searchParams.get("revisionId");
    if (revisionId) {
      return { revision: await obtenerRevision({}, proyectoId, idSeguro(revisionId, "revisionId")) };
    }
    return { revisiones: await listarRevisiones({}, proyectoId) };
  },
});

const EsquemaCrear = z.object({
  proyectoId: z.string().min(1),
  titulo: z.string().trim().min(1, "Escribe un nombre para la revisión.").max(160),
});

export const POST = crearRutaAsistente({
  asistente: "revisor-contratos-edicion",
  permiso: "proyectos",
  consumoCuota: 0,
  rateLimit: EDICION,
  esquemaBody: EsquemaCrear,
  async handler({ body, proyectoId, uid }) {
    const revision = await crearRevision({}, { proyectoId, titulo: body.titulo, uid });
    return { revision: { ...revision, desactualizada: false } };
  },
});

const Base = { proyectoId: z.string().min(1), revisionId: z.string().min(1) };
const EsquemaEditar = z.discriminatedUnion("accion", [
  z.object({ ...Base, accion: z.literal("riesgo"), riesgoId: z.string().min(1), cambios: CambiosRiesgoSchema }),
  z.object({ ...Base, accion: z.literal("conflicto"), conflictoId: z.string().min(1), estado: z.enum(ESTADOS_RIESGO) }),
  z.object({
    ...Base,
    accion: z.literal("estado"),
    estado: z.enum(ESTADOS_ASISTENTE),
    reconoceNoVerificadas: z.boolean().optional(),
  }),
  z.object({ ...Base, accion: z.literal("titulo"), titulo: z.string().trim().min(1).max(160) }),
]);

export const PATCH = crearRutaAsistente({
  asistente: "revisor-contratos-edicion",
  permiso: "proyectos",
  consumoCuota: 0,
  rateLimit: EDICION,
  esquemaBody: EsquemaEditar,
  async handler({ body, proyectoId }) {
    const revisionId = idSeguro(body.revisionId, "revisionId");
    const base = { proyectoId, revisionId };
    switch (body.accion) {
      case "riesgo":
        return { revision: await editarRiesgo({}, { ...base, riesgoId: body.riesgoId, cambios: body.cambios }) };
      case "conflicto":
        return { revision: await editarConflicto({}, { ...base, conflictoId: body.conflictoId, estado: body.estado }) };
      case "estado":
        return {
          revision: await cambiarEstadoRevision({}, { ...base, estado: body.estado, reconoceNoVerificadas: body.reconoceNoVerificadas }),
        };
      case "titulo":
        return { revision: await renombrarRevision({}, { ...base, titulo: body.titulo }) };
    }
  },
});

export const DELETE = crearRutaAsistente({
  asistente: "revisor-contratos-edicion",
  permiso: "proyectos",
  consumoCuota: 0,
  rateLimit: EDICION,
  async handler({ req, proyectoId }) {
    const revisionId = idSeguro(new URL(req.url).searchParams.get("revisionId"), "revisionId");
    await eliminarRevision({}, proyectoId, revisionId);
    return { ok: true };
  },
});
