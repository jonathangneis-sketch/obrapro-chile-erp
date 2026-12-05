/**
 * Revisor de contratos — informe PDF.
 *
 *   GET ?proyectoId=…&revisionId=…
 *
 * PDF con la marca ObraPro, el logo de la empresa, el aviso de IA y de que no
 * es asesoría legal. Se genera al pedirlo con el estado actual de la revisión
 * (un borrador sale marcado como «no emitido», y toda cita no verificada sale
 * como «NO VERIFICADA»). No llama al modelo: no consume cuota. Se descarga con
 * `fetch` + token (no es un enlace directo).
 */
import { NextResponse } from "next/server";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { nombreArchivoInforme } from "@/lib/domain/asistentes/contratos/presentacion";
import { generarInformeContrato } from "@/lib/services/asistentes/revisorContratosPdfService";
import { idSeguro } from "@/lib/services/asistentes/revisorContratosService";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";

export const runtime = "nodejs";
export const maxDuration = 30;

export const GET = crearRutaAsistente({
  asistente: "revisor-contratos-pdf",
  permiso: "proyectos",
  soloLectura: true,
  consumoCuota: 0,
  rateLimit: { maxRequests: 20, windowMs: 60_000 },
  async handler({ req, proyectoId, organizationId }) {
    const revisionId = idSeguro(new URL(req.url).searchParams.get("revisionId"), "revisionId");
    const { buffer, revision } = await generarInformeContrato({}, { proyectoId, organizationId, revisionId });
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombreArchivoSeguro(nombreArchivoInforme(revision.titulo), "revision.pdf")}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
});
