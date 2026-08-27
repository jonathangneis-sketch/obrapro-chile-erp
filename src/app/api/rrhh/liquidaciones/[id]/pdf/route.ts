/**
 * GET /api/rrhh/liquidaciones/[id]/pdf
 *
 * Devuelve a RRHH el MISMO PDF oficial que recibió el trabajador.
 *
 * Antes, el botón de descarga del panel generaba un PDF distinto en el
 * navegador con jsPDF. Eso producía dos documentos para una misma liquidación:
 * el que se descargaba internamente y el que veía el trabajador, con distinto
 * diseño y sin código de verificación. Cuando alguien reclama por una cifra,
 * empresa y trabajador tienen que estar mirando exactamente el mismo papel.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { descargarPdfLiquidacion } from "@/lib/services/pdf/liquidacionPdfService";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const liq = await liquidacionAdminRepository.getLiquidacion(id, auth.sesion.organizationId);
    if (!liq) {
      return NextResponse.json({ error: "Liquidación no encontrada." }, { status: 404 });
    }
    if (!liq.pdfStoragePath) {
      return NextResponse.json(
        { error: "Esta liquidación todavía no ha sido emitida. Emítela para generar el documento oficial." },
        { status: 409 },
      );
    }

    const buffer = await descargarPdfLiquidacion(liq.pdfStoragePath);
    if (!buffer) {
      return NextResponse.json({ error: "El archivo no está disponible." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Liquidacion_${liq.periodo}_${liq.trabajadorRut}.pdf"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/rrhh/liquidaciones/pdf] Error:", error);
    return NextResponse.json({ error: "No se pudo abrir el documento." }, { status: 500 });
  }
}
