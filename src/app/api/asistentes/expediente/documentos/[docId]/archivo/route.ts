/**
 * GET /api/asistentes/expediente/documentos/{docId}/archivo?proyectoId=…
 *
 * Entrega el PDF original (streaming autenticado, sin URL firmada: el bucket
 * está cerrado a todo cliente). Solo lectura; no usa el modelo.
 */

import { crearRutaAsistente } from "@/lib/ai/asistentes";
import { servicioExpediente } from "@/lib/services/asistentes/expedienteService";
import { validarDocId } from "@/lib/services/asistentes/expedienteId";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";

export const runtime = "nodejs";

type Contexto = { params: Promise<{ docId: string }> };

export function GET(req: Request, contexto: Contexto) {
  return crearRutaAsistente({
    asistente: "expediente-biblioteca",
    permiso: "proyectos",
    soloLectura: true,
    consumoCuota: 0,
    rateLimit: { maxRequests: 30, windowMs: 60_000 },
    async handler({ proyectoId }) {
      const { docId } = await contexto.params;
      const { bytes, nombre } = await (await servicioExpediente()).archivo(proyectoId, validarDocId(docId));
      const seguro = nombreArchivoSeguro(nombre, "documento.pdf");
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${seguro}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    },
  })(req, contexto);
}
