/**
 * DELETE /api/asistentes/expediente/documentos/{docId}?proyectoId=…
 *
 * Elimina el documento, sus páginas y el PDF original. Si era la versión
 * vigente, la anterior más reciente vuelve a serlo. No usa el modelo.
 */

import { crearRutaAsistente } from "@/lib/ai/asistentes";
import { servicioExpediente } from "@/lib/services/asistentes/expedienteService";
import { validarDocId } from "@/lib/services/asistentes/expedienteId";

export const runtime = "nodejs";

type Contexto = { params: Promise<{ docId: string }> };

export function DELETE(req: Request, contexto: Contexto) {
  return crearRutaAsistente({
    asistente: "expediente-biblioteca",
    permiso: "proyectos",
    consumoCuota: 0,
    rateLimit: { maxRequests: 30, windowMs: 60_000 },
    async handler({ proyectoId }) {
      const { docId } = await contexto.params;
      await (await servicioExpediente()).eliminarDocumento(proyectoId, validarDocId(docId));
      return { ok: true };
    },
  })(req, contexto);
}
