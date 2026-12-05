/**
 * GET /api/rrhh/vacaciones/[id]/comprobante
 *
 * Sirve el PDF del comprobante de feriado legal por streaming autenticado.
 * RRHH y el trabajador descargan el mismo archivo desde Storage, sin URL firmada
 * (mismo patrón que /api/portal/liquidaciones/[id]/pdf).
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, verificarSesionPortal, ROLES_NOMINA } from "@/lib/auth/apiSession";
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
  const authStaff = await verificarSesionStaff(request, ROLES_NOMINA);
  let organizationId: string | null = null;
  let trabajadorIdPortal: string | null = null;

  if (authStaff.ok) {
    organizationId = authStaff.sesion.organizationId;
  } else {
    // Intento portal
    const authPortal = await verificarSesionPortal(request);
    if (authPortal.ok) {
      organizationId = authPortal.sesion.organizationId;
      trabajadorIdPortal = authPortal.sesion.trabajadorId;
    }
  }

  if (!organizationId) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  try {
    const snap = await adminDb().collection("vacaciones").doc(id).get();
    if (!snap.exists) return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });

    const data = snap.data()!;
    if (data.organizationId !== organizationId) {
      return NextResponse.json({ error: "Solicitud no encontrada." }, { status: 404 });
    }

    // Si la sesión es de portal, solo puede descargar el comprobante de su propia solicitud
    if (trabajadorIdPortal && data.trabajadorId !== trabajadorIdPortal) {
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
      const empresaDoc = empresaDocumentoDesdeOrganizacion(org ? {
        nombre: org.nombre,
        rut: org.rut,
        razonSocial: org.razonSocial,
        giro: org.giro,
        representanteLegal: org.representanteLegal,
        rutRepresentanteLegal: org.rutRepresentanteLegal,
        cargoRL: org.cargoRL,
        logoDocumento: org.logoDocumento,
      } : null);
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
    const nombre = `ComprobanteFeriado_${id.replace(/[^A-Za-z0-9._-]/g, "").slice(-8).toUpperCase()}.pdf`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombre}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/rrhh/vacaciones/comprobante] Error:", error);
    return NextResponse.json({ error: "No se pudo descargar el comprobante." }, { status: 500 });
  }
}
