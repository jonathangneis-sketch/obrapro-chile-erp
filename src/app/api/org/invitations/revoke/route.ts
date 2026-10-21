import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { puedeGestionarEquipo } from "@/lib/auth/rolesOrg";
import { motivoEmailNoVerificado } from "@/lib/auth/emailVerificado";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  handleApiError,
  badRequest,
  unauthorized,
  forbidden,
  tooManyRequests,
} from "@/lib/infrastructure/apiError";

/**
 * POST /api/org/invitations/revoke
 *
 * Cancela una invitación pendiente. `invitaciones` es update:false desde el
 * cliente, así que la revocación ocurre server-side tras verificar que el
 * solicitante es owner/editor de la MISMA organización dueña de la invitación.
 *
 * Body: { idToken: string, invId: string }
 * Rate limit: 10 req/min por IP — revocar es infrecuente en uso legítimo.
 */
export async function POST(request: NextRequest) {
  // ── Rate limiting ────────────────────────────────────────────────────────
  const ip = getClientIp(request);
  const rl = await checkRateLimit(
    `invitations:revoke:${ip}`,
    RATE_LIMIT_CONFIGS.AUTH,
  );
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  let body: { idToken?: string; invId?: string };
  try {
    body = (await request.json()) as { idToken?: string; invId?: string };
  } catch {
    return badRequest("Body JSON inválido");
  }

  const { idToken, invId } = body;

  if (!idToken || typeof idToken !== "string" || idToken.length < 10) {
    return badRequest("Falta idToken");
  }
  if (!invId || typeof invId !== "string" || invId.length < 10) {
    return badRequest("Falta invId con formato válido");
  }

  // ── Verificar sesión ─────────────────────────────────────────────────────
  let uid: string;
  let organizationId: string | undefined;
  let rolAplicacionActor: string | undefined;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken, true);
    if (decoded.portal === true) {
      return forbidden("Esta cuenta no puede gestionar el equipo.");
    }
    const emailNoVerificado = motivoEmailNoVerificado(decoded);
    if (emailNoVerificado) return forbidden(emailNoVerificado);
    uid = decoded.uid;
    organizationId = decoded.organizationId as string | undefined;
    rolAplicacionActor = decoded.rolAplicacion as string | undefined;
  } catch {
    return unauthorized("Token de sesión inválido o expirado");
  }

  if (!organizationId) {
    return forbidden("Sin organización activa");
  }

  try {
    // ── Verificar membresía real + rol de administración (server-side) ────
    const orgSnap = await adminDb()
      .collection("organizaciones")
      .doc(organizationId)
      .get();
    const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;
    if (
      !orgSnap.exists ||
      !puedeGestionarEquipo({
        rolTenancy: members[uid],
        rolAplicacion: rolAplicacionActor,
      })
    ) {
      return forbidden(
        "Solo un administrador de la organización puede revocar invitaciones",
      );
    }

    // ── Buscar y validar la invitación ────────────────────────────────────
    const invRef = adminDb().collection("invitaciones").doc(invId);
    const invSnap = await invRef.get();
    if (!invSnap.exists) {
      return NextResponse.json(
        { error: "Invitación no encontrada" },
        { status: 404 },
      );
    }

    // Verificar que la invitación pertenece a la MISMA organización del solicitante.
    // Sin esta verificación, un owner de org-A podría revocar invitaciones de org-B
    // si conoce el invId (IDOR — Insecure Direct Object Reference).
    if ((invSnap.data()?.organizationId as string) !== organizationId) {
      return forbidden("No tienes permisos sobre esta invitación");
    }

    // Solo se pueden cancelar invitaciones en estado pendiente
    const estadoActual = invSnap.data()?.estado as string;
    if (estadoActual !== "pendiente") {
      return NextResponse.json(
        {
          error: `No se puede revocar una invitación en estado '${estadoActual}'`,
        },
        { status: 409 },
      );
    }

    // ── Actualizar estado ─────────────────────────────────────────────────
    await invRef.update({
      estado: "cancelada",
      canceladaPor: uid,
      canceladaEn: new Date().toISOString(),
    });

    await registrarAuditoria({
      organizationId,
      entidad: "invitacion",
      entidadId: invId,
      accion: "revocada",
      realizadoPor: uid,
      rolUsuario: members[uid],
      valorAnterior: { estado: estadoActual },
      valorNuevo: { estado: "cancelada" },
      ipCliente: ip,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError("invitations/revoke", error, request);
  }
}
