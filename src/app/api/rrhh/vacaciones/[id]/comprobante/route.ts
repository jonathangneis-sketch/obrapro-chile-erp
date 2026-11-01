/**
 * GET /api/rrhh/vacaciones/[id]/comprobante
 *
 * Sirve el PDF del comprobante de feriado legal por streaming autenticado.
 * RRHH y el trabajador descargan el mismo archivo desde Storage, sin URL firmada
 * (mismo patrón que /api/portal/liquidaciones/[id]/pdf).
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { leerPdfTolerante } from "@/lib/services/pdf/storageTolerante";
import { generarYSubirComprobanteFeriado } from "@/lib/services/pdf/comprobanteFeriadoPdfService";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { toDate } from "@/lib/shared/trabajador";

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
    organizationId = (authStaff as unknown as { sesion: { organizationId: string } }).sesion.organizationId;
  } else {
    // Intento portal
    const { verificarSesionPortal } = await import("@/lib/auth/apiSession");
    const authPortal = await verificarSesionPortal(request).catch(() => ({ ok: false }));
    if (authPortal.ok) organizationId = (authPortal as unknown as { sesion: { organizationId: string } }).sesion.organizationId;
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
    if (!data.comprobantePath && data.estado !== "Aprobado") {
      return NextResponse.json({ error: "El comprobante PDF aún no ha sido generado." }, { status: 409 });
    }

    // Copia archivada en Storage; si no hay (bucket sin crear o archivo
    // ausente) se regenera con los datos guardados al aprobar la solicitud.
    let buffer = data.comprobantePath ? await leerPdfTolerante(data.comprobantePath) : null;
    if (!buffer) {
      const [trabajador, org] = await Promise.all([
        liquidacionAdminRepository.getTrabajador(data.trabajadorId as string, organizationId),
        liquidacionAdminRepository.getOrganizacionCompleta(organizationId),
      ]);
      const empresaDoc = empresaDocumentoDesdeOrganizacion((org ?? {}) as unknown as Record<string, unknown>);
      const aprobadoFecha = toDate(data.aprobadoEn);
      const regenerado = await generarYSubirComprobanteFeriado({
        organizationId,
        solicitudId: id,
        trabajadorNombre:
          data.trabajadorNombre ??
          (trabajador ? `${trabajador.nombres} ${trabajador.apellidos}` : "—"),
        trabajadorRut: data.trabajadorRut ?? trabajador?.rut ?? "",
        cargoId: data.cargoId ?? trabajador?.cargoId ?? "",
        empresa: empresaDoc,
        empresaNombre: empresaDoc.nombre,
        empresaRut: empresaDoc.rut || "—",
        aprobadoPorNombre: empresaDoc.representante || "RRHH",
        fechaInicio: data.fechaInicio ?? "—",
        fechaFin: data.fechaFin ?? "—",
        diasHabiles: Number(data.dias) || 0,
        saldoAnterior: Number(data.saldoAntes) || 0,
        saldoRestante: Number(data.saldoDespues) || 0,
        aprobadoEn: aprobadoFecha ? fechaISOChile(aprobadoFecha) : fechaISOChile(),
      });
      buffer = regenerado.buffer;
    }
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
