/**
 * GET /api/asistentes/reporte-semanal/pdf?proyectoId=…&clave=2026-W42
 *
 * PDF del reporte con la marca ObraPro, el logo de la empresa y la curva S. Se
 * genera al pedirlo, con el estado actual del reporte (un borrador sale marcado
 * como «no emitido»). Header: Authorization: Bearer <idToken> — se descarga con
 * `fetch` y no con un enlace directo.
 */
import { NextResponse } from "next/server";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { RE_CLAVE_SEMANA } from "@/lib/domain/asistentes/reporteSemanal";
import { leerOrganizacion } from "@/lib/repositories/asistentes/ReporteSemanalAdminRepository";
import { ASISTENTE_REPORTE_SEMANAL, leerReporte } from "@/lib/services/asistentes/reporteSemanalService";
import { dependenciasReporteProduccion } from "@/lib/services/asistentes/reporteSemanalDeps";
import { generarPdfReporteSemanal, nombreArchivoReporteSemanal } from "@/lib/services/asistentes/reporteSemanalPdfService";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";

export const runtime = "nodejs";
export const maxDuration = 30;

export const GET = crearRutaAsistente({
  asistente: `${ASISTENTE_REPORTE_SEMANAL}-pdf`,
  permiso: "proyectos",
  consumoCuota: 0,
  soloLectura: true,
  rateLimit: { maxRequests: 20, windowMs: 60_000 },
  async handler(ctx) {
    const clave = new URL(ctx.req.url).searchParams.get("clave") ?? "";
    if (!RE_CLAVE_SEMANA.test(clave)) throw new ErrorAsistente("solicitud_invalida", "Clave de semana inválida.");
    const reporte = await leerReporte(dependenciasReporteProduccion(), ctx.proyectoId, clave);
    if (!reporte || reporte.organizationId !== ctx.organizationId) {
      throw new ErrorAsistente("proyecto_no_encontrado", "No hay reporte para esa semana.");
    }
    const { integridadOk, ...doc } = reporte;
    const buffer = await generarPdfReporteSemanal({ doc, org: await leerOrganizacion(ctx.organizationId), integridadOk });
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombreArchivoSeguro(nombreArchivoReporteSemanal(doc), "reporte.pdf")}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
});
