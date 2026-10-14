/**
 * Revisor de contratos — texto de una página guardada (para «ver página»).
 *
 *   GET ?proyectoId=…&revisionId=…&documentoId=…&pagina=…
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { idSeguro, obtenerPagina } from "@/lib/services/asistentes/revisorContratosService";

export const runtime = "nodejs";

export const GET = crearRutaAsistente({
  asistente: "revisor-contratos-lectura",
  permiso: "proyectos",
  soloLectura: true,
  consumoCuota: 0,
  rateLimit: { maxRequests: 120, windowMs: 60_000 },
  async handler({ req, proyectoId }) {
    const q = new URL(req.url).searchParams;
    const pagina = Number(q.get("pagina"));
    if (!Number.isInteger(pagina) || pagina < 1) {
      throw new ErrorAsistente("solicitud_invalida", "Indica un número de página válido.");
    }
    return obtenerPagina({}, {
      proyectoId,
      revisionId: idSeguro(q.get("revisionId"), "revisionId"),
      documentoId: idSeguro(q.get("documentoId"), "documentoId"),
      pagina,
    });
  },
});
