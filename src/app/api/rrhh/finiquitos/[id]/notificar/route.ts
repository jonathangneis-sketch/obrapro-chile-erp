/**
 * POST /api/rrhh/finiquitos/[id]/notificar
 *
 * Avisa por correo al trabajador que su finiquito está disponible para revisión
 * y firma. Es una acción explícita de RRHH (no automática): un finiquito se
 * notifica recién cuando está revisado y listo para ratificar (Art. 177 CT).
 *
 * No escribe sobre el finiquito: es un documento legal y se trata como snapshot.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { notificarFiniquito } from "@/lib/services/email/rrhhNotificaciones";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { CAUSAL_FINIQUITO_LABELS, type CausalFiniquito } from "@/lib/domain/hr/finiquitoCalculos";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import type { Trabajador } from "@/types/rrhh";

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

  const limite = await checkRateLimit(`notificar-finiquito:${sesion.uid}`, LIMITE);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiados envíos seguidos. Espera un minuto." }, { status: 429 });
  }

  try {
    const finiquito = await documentosLaboralesAdminRepository.getFiniquito(id, sesion.organizationId);
    if (!finiquito) return NextResponse.json({ error: "Finiquito no encontrado." }, { status: 404 });

    const tSnap = await adminDb().collection("trabajadores").doc(finiquito.trabajadorId).get();
    const trabajador = tSnap.exists ? ({ id: tSnap.id, ...tSnap.data() } as Trabajador) : null;
    if (!trabajador || (trabajador as { organizationId?: string }).organizationId !== sesion.organizationId) {
      return NextResponse.json({ error: "Trabajador del finiquito no encontrado." }, { status: 404 });
    }

    const destinatario = correoDeTrabajador(trabajador);
    if (!destinatario) {
      return NextResponse.json(
        { error: "El trabajador no tiene correo registrado. Agrégalo en su ficha para poder notificarle." },
        { status: 422 },
      );
    }

    const org = await liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId);
    // Mismas etiquetas que el formulario y el PDF del finiquito (incluye las
    // causales del Art. 160 por numeral, 161 inc. 2° y 163 bis).
    const causalLabel = CAUSAL_FINIQUITO_LABELS[finiquito.causal as CausalFiniquito];
    const fechaTermino = finiquito.fechaTermino?.toDate?.()
      ? fechaISOChile(finiquito.fechaTermino.toDate())
      : "—";

    const resultado = await notificarFiniquito({
      destinatario,
      nombreTrabajador: `${trabajador.nombres} ${trabajador.apellidos}`.trim(),
      empresaNombre: org?.razonSocial ?? org?.nombre ?? "Tu empleador",
      fechaTermino,
      causalLabel: causalLabel ?? String(finiquito.causal),
      montoTotal: finiquito.total,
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
    console.error("[api/rrhh/finiquitos/notificar] Error:", error);
    return NextResponse.json({ error: "No se pudo notificar al trabajador." }, { status: 500 });
  }
}
