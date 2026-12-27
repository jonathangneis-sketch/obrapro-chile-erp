/**
 * GET /api/asistentes/expediente/documentos/{docId}/paginas/{n}?proyectoId=…
 *
 * Texto de una página guardada (para el botón «ver página» de las citas).
 * Solo lectura; no usa el modelo.
 */

import { crearRutaAsistente, ErrorAsistente } from "@/lib/ai/asistentes";
import { servicioExpediente } from "@/lib/services/asistentes/expedienteService";
import { validarDocId } from "@/lib/services/asistentes/expedienteId";

export const runtime = "nodejs";

type Contexto = { params: Promise<{ docId: string; n: string }> };

export function GET(req: Request, contexto: Contexto) {
  return crearRutaAsistente({
    asistente: "expediente-biblioteca",
    permiso: "proyectos",
    soloLectura: true,
    consumoCuota: 0,
    rateLimit: { maxRequests: 120, windowMs: 60_000 },
    async handler({ proyectoId }) {
      const { docId, n } = await contexto.params;
      const pagina = Number(n);
      if (!Number.isInteger(pagina) || pagina < 1 || pagina > 100_000) {
        throw new ErrorAsistente("solicitud_invalida", "Número de página inválido.");
      }
      return (await servicioExpediente()).verPagina(proyectoId, validarDocId(docId), pagina);
    },
  })(req, contexto);
}
