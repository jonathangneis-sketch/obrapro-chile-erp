/**
 * POST /api/rrhh/contratos/[id]/notificar
 *
 * Avisa por correo al trabajador que su contrato de trabajo está disponible
 * en el portal para revisión y firma (Art. 9 CT: el contrato debe constar por
 * escrito y firmarse dentro de 15 días desde el ingreso, 5 si es por obra).
 * Acción explícita de RRHH, no automática al crear el borrador.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { notificarContratoCreado } from "@/lib/services/email/rrhhNotificaciones";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import type { ContratoTrabajo, Trabajador } from "@/types/rrhh";

export const runtime = "nodejs";

const LIMITE = { maxRequests: 10, windowMs: 60_000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { sesion } = auth;

  const limite = await checkRateLimit(`notificar-contrato:${sesion.uid}`, LIMITE);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiados envíos seguidos. Espera un minuto." }, { status: 429 });
  }

  try {
    const cSnap = await adminDb().collection("contratos_trabajo").doc(id).get();
    const contrato = cSnap.exists ? ({ id: cSnap.id, ...cSnap.data() } as ContratoTrabajo) : null;
    if (!contrato || contrato.organizationId !== sesion.organizationId) {
      return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });
    }
    // El portal no muestra borradores: avisar de uno sería mandar al
    // trabajador a buscar un documento que no puede ver.
    if (contrato.estadoContrato === "borrador") {
      return NextResponse.json(
        { error: "El contrato sigue en borrador. Apruébalo para firma antes de avisar al trabajador." },
        { status: 409 },
      );
    }

    const tSnap = await adminDb().collection("trabajadores").doc(contrato.trabajadorId).get();
    const trabajador = tSnap.exists ? ({ id: tSnap.id, ...tSnap.data() } as Trabajador) : null;
    if (!trabajador || (trabajador as { organizationId?: string }).organizationId !== sesion.organizationId) {
      return NextResponse.json({ error: "Trabajador del contrato no encontrado." }, { status: 404 });
    }

    const destinatario = correoDeTrabajador(trabajador);
    if (!destinatario) {
      return NextResponse.json(
        { error: "El trabajador no tiene correo registrado. Agrégalo en su ficha para poder notificarle." },
        { status: 422 },
      );
    }

    const org = await liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId);
    const fechaInicio = contrato.fechaInicio?.toDate?.()
      ? contrato.fechaInicio.toDate().toISOString().slice(0, 10)
      : "—";

    const resultado = await notificarContratoCreado({
      destinatario,
      nombreTrabajador: contrato.trabajadorNombre || `${trabajador.nombres} ${trabajador.apellidos}`.trim(),
      empresaNombre: org?.razonSocial ?? org?.nombre ?? "Tu empleador",
      tipoContrato: contrato.tipoContrato,
      cargo: contrato.cargo,
      fechaInicio,
      portalUrl: `${resolverAppOrigin(request)}/portal/documentos`,
    });

    if (!resultado.ok) {
      // El detalle del transporte (host SMTP, usuario, respuesta del proveedor)
      // queda en el log del servidor; al navegador solo sale un mensaje fijo.
      console.error("[api/rrhh/notificar] Falló el envío de correo:", resultado.error);
      return NextResponse.json({ ok: false, error: "No se pudo enviar el correo. Inténtalo de nuevo en unos minutos." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, mensaje: `Aviso enviado a ${destinatario}.` });
  } catch (error) {
    console.error("[api/rrhh/contratos/notificar] Error:", error);
    return NextResponse.json({ error: "No se pudo notificar al trabajador." }, { status: 500 });
  }
}
