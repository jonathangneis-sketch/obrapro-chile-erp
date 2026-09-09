/**
 * GET /api/rrhh/vacaciones/[id]/comprobante
 *
 * Sirve el PDF del comprobante de feriado legal por streaming autenticado.
 * RRHH y el trabajador descargan el mismo archivo desde Storage, sin URL firmada
 * (mismo patrón que /api/portal/liquidaciones/[id]/pdf).
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb, adminStorage } from "@/lib/firebaseAdmin";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  // Permitir acceso desde el panel de RRHH (staff) o desde el portal del trabajador
  // Intentamos autenticación de staff primero; si falla, intentamos portal.
  const authStaff = await verificarSesionStaff(request, ROLES_NOMINA).catch(() => ({ ok: false }));
  let organizationId: string | null = null;

  if (authStaff.ok) {
    organizationId = (authStaff as any).sesion.organizationId;
  } else {
    // Intento portal
    const { verificarSesionPortal } = await import("@/lib/auth/apiSession");
    const authPortal = await verificarSesionPortal(request).catch(() => ({ ok: false }));
    if (authPortal.ok) organizationId = (authPortal as any).sesion.organizationId;
  }

  if (!organizationId) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const snap = await adminDb().collection("vacaciones").doc(id).get();
    if (!snap.exists) return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });

    const data = snap.data()!;
    if (data.organizationId !== organizationId) {
      return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });
    }
    if (!data.comprobantePath) {
      return NextResponse.json({ error: "El comprobante PDF aún no ha sido generado." }, { status: 409 });
    }

    const file = adminStorage().file(data.comprobantePath);
    const [existe] = await file.exists();
    if (!existe) return NextResponse.json({ error: "Archivo no encontrado en Storage." }, { status: 404 });

    const [buffer] = await file.download();
    const nombre   = `ComprobanteFeriado_${id.slice(-8).toUpperCase()}.pdf`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":           "application/pdf",
        "Content-Disposition":    `inline; filename="${nombre}"`,
        "Cache-Control":          "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/rrhh/vacaciones/comprobante] Error:", error);
    return NextResponse.json({ error: "No se pudo descargar el comprobante." }, { status: 500 });
  }
}
