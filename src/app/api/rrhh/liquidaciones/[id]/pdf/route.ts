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
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { liquidacionEmisionService } from "@/lib/services/liquidacionEmisionService";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  const limite = await checkRateLimit(`pdf-liquidacion:${auth.sesion.uid}`, { maxRequests: 30, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas descargas seguidas. Espera un momento." }, { status: 429 });
  }

  try {
    const resultado = await liquidacionEmisionService.obtenerPdf(
      id,
      auth.sesion.organizationId,
      resolverAppOrigin(request),
    );
    if (!resultado) {
      return NextResponse.json(
        { error: "Liquidación o archivo no disponible." },
        { status: 404 },
      );
    }

    return new NextResponse(new Uint8Array(resultado.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Liquidacion_${String(resultado.periodo).replace(/[^0-9-]/g, "")}_${String(resultado.rut).replace(/[^a-zA-Z0-9-]/g, "").slice(0, 12)}.pdf"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/rrhh/liquidaciones/pdf] Error:", error);
    return NextResponse.json(
      { error: "No se pudo abrir el documento." },
      { status: 500 },
    );
  }
}
