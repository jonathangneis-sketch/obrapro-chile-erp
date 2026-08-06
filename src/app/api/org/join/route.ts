import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { registrarAuditoria } from "@/lib/services/auditLogService";

// Mensaje genérico para evitar enumeración de tokens.
const ERR_INVALID = { error: "Invitación inválida o expirada" } as const;

/**
 * POST /api/org/join
 *
 * Acepta una invitación: agrega al usuario autenticado como miembro de la
 * organización y le otorga el custom claim de tenancy con el RolObrasPro correcto.
 *
 * Flujo:
 *   1. Verifica el idToken → uid.
 *   2. Busca la invitación por token; valida estado=pendiente y no expirada.
 *   3. Agrega uid a organizaciones/{orgId}.members con el rol ObraPro.
 *   4. Marca la invitación como aceptada.
 *   5. Escribe users/{uid}.organizationId + role con el RolObrasPro.
 *   6. Setea el custom claim { organizationId, role: RolObrasPro }.
 *
 * El cliente debe luego llamar a getIdToken(true) para refrescar el claim.
 *
 * Body: { idToken: string, token: string }
 */
export async function POST(request: NextRequest) {
  // Rate limiting — 10 intentos/min por IP para dificultar brute-force de tokens.
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`join:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera un momento." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.resetInMs / 1000)) },
      },
    );
  }

  try {
    const body = (await request.json()) as { idToken?: string; token?: string };
    const { idToken, token } = body;

    if (!idToken || !token) {
      return NextResponse.json(ERR_INVALID, { status: 400 });
    }

    // 1. Verificar token de sesión → uid del invitado.
    let uid: string;
    let emailUsuario: string | undefined;
    try {
      const decoded = await adminAuth().verifyIdToken(idToken);
      uid = decoded.uid;
      emailUsuario = decoded.email;
    } catch {
      return NextResponse.json({ error: "Token inválido" }, { status: 401 });
    }

    // 2. Buscar la invitación por su token seguro.
    const invQuery = await adminDb()
      .collection("invitaciones")
      .where("token", "==", token)
      .limit(1)
      .get();

    if (invQuery.empty) {
      return NextResponse.json(ERR_INVALID, { status: 404 });
    }

    const invDoc = invQuery.docs[0];
    const inv = invDoc.data();

    if (inv.estado !== "pendiente") {
      return NextResponse.json(ERR_INVALID, { status: 409 });
    }
    if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) {
      await invDoc.ref.update({ estado: "expirada" }).catch(() => {});
      return NextResponse.json(ERR_INVALID, { status: 410 });
    }

    const organizationId = inv.organizationId as string;

    // RBAC unificado: la invitación lleva rolAplicacion (RolObrasPro) y opcionalmente
    // el rolTenancy (owner/editor/lector). Si no viene rolTenancy, se deriva del
    // rolAplicacion: roles de gestión → editor, roles de solo lectura → lector.
    const rolAplicacion = (inv.rolAplicacion as string) ?? (inv.rol as string) ?? "ADMIN";
    const READ_ONLY_ROLES = new Set(["ITO", "CLIENTE", "SUBCONTRATISTA"]);
    const rolTenancy: "owner" | "editor" | "lector" = READ_ONLY_ROLES.has(rolAplicacion)
      ? "lector"
      : "editor";

    // Verificar que la organización existe
    const orgRef = adminDb().collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) {
      return NextResponse.json(ERR_INVALID, { status: 404 });
    }

    // 3-5. Escritura atómica: membresía + marcar invitación + datos del usuario.
    const batch = adminDb().batch();

    // 3. Actualizar org.members con rolTenancy (owner/editor/lector = lo que Firestore Rules usa)
    batch.update(orgRef, { [`members.${uid}`]: rolTenancy });

    // 4. Marcar invitación como aceptada
    batch.update(invDoc.ref, {
      estado: "aceptada",
      aceptadaPor: uid,
      aceptadaEn: new Date().toISOString(),
    });

    // 5. Persistir en usuarios/{uid} (colección canónica) con ambos roles
    batch.set(
      adminDb().collection("usuarios").doc(uid),
      {
        organizationId,
        rolAplicacion,             // RolObrasPro: para UI y PERMISSIONS map
        email: emailUsuario ?? FieldValue.delete(),
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );

    await batch.commit();

    // 6. Setear ambos custom claims en el JWT
    //    role        = rolTenancy  → Firestore Rules lo usa
    //    rolAplicacion = RolObrasPro → la UI (PERMISSIONS map) lo usa
    await adminAuth().setCustomUserClaims(uid, {
      organizationId,
      role: rolTenancy,
      rolAplicacion,
    });

    await registrarAuditoria({
      organizationId,
      entidad: "membresia",
      entidadId: uid,
      accion: "union_aceptada",
      realizadoPor: uid,
      valorNuevo: { rolTenancy, rolAplicacion, invitacionId: invDoc.id },
      motivo: `${emailUsuario ?? uid} se unió vía invitación`,
      ipCliente: ip,
    });

    return NextResponse.json({
      ok: true,
      organizationId,
      rolTenancy,
      rolAplicacion,
      message:
        "Te uniste a la organización. Refresca el token con getIdToken(true).",
    });
  } catch (error) {
    console.error("Error aceptando invitación:", error);
    return NextResponse.json(
      { error: "Error interno al aceptar la invitación" },
      { status: 500 },
    );
  }
}
