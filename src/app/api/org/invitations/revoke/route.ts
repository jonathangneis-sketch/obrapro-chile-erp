import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";

const ROLES_QUE_GESTIONAN = new Set(["owner", "editor"]);

/**
 * POST /api/org/invitations/revoke
 *
 * Cancela una invitación pendiente. `invitaciones` es update:false desde el
 * cliente, así que la revocación ocurre server-side tras verificar que el
 * solicitante es owner/editor de la MISMA organización dueña de la invitación.
 *
 * Body: { idToken: string, invId: string }
 */
export async function POST(request: NextRequest) {
  let body: { idToken?: string; invId?: string };
  try {
    body = (await request.json()) as { idToken?: string; invId?: string };
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }
  const { idToken, invId } = body;
  if (!idToken || !invId) {
    return NextResponse.json({ error: "Faltan parámetros" }, { status: 400 });
  }

  let uid: string;
  let organizationId: string | undefined;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
    organizationId = decoded.organizationId as string | undefined;
  } catch {
    return NextResponse.json({ error: "Token inválido" }, { status: 401 });
  }
  if (!organizationId) {
    return NextResponse.json(
      { error: "Sin organización activa" },
      { status: 403 },
    );
  }

  // El solicitante debe ser owner/editor de su organización.
  const orgSnap = await adminDb()
    .collection("organizaciones")
    .doc(organizationId)
    .get();
  const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;
  if (!orgSnap.exists || !ROLES_QUE_GESTIONAN.has(members[uid] ?? "")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const invRef = adminDb().collection("invitaciones").doc(invId);
  const invSnap = await invRef.get();
  if (!invSnap.exists) {
    return NextResponse.json(
      { error: "Invitación no encontrada" },
      { status: 404 },
    );
  }
  // No permitir revocar invitaciones de OTRA organización.
  if ((invSnap.data()?.organizationId as string) !== organizationId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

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
    valorAnterior: { estado: invSnap.data()?.estado },
    valorNuevo: { estado: "cancelada" },
    ipCliente: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
