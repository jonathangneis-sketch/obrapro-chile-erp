import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import type { RolObrasPro } from "@/types/core";

const ROLES_PERMITIDOS: RolObrasPro[] = [
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "PRESUPUESTADOR",
  "RRHH",
  "CONTADOR",
  "BODEGUERO",
  "ITO",
  "CLIENTE",
  "SUBCONTRATISTA",
];

/** Roles que pueden invitar a otros miembros */
const ROLES_PUEDEN_INVITAR: RolObrasPro[] = ["SUPER_ADMIN", "ADMIN"];

/**
 * GET /api/org/invitations
 * Lista invitaciones pendientes de la organización del usuario.
 * Auth: header `Authorization: Bearer <idToken>`
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const idToken = authHeader.slice(7);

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

  const orgSnap = await adminDb()
    .collection("organizaciones")
    .doc(organizationId)
    .get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organización no encontrada" },
      { status: 404 },
    );
  }
  const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;
  if (!members[uid]) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const snap = await adminDb()
    .collection("invitaciones")
    .where("organizationId", "==", organizationId)
    .where("estado", "==", "pendiente")
    .get();

  const invitaciones = snap.docs.map((d) => {
    const v = d.data();
    return {
      id: d.id,
      email: (v.email as string) ?? "",
      rol: (v.rol as string) ?? "ADMIN",
      expiresAt: (v.expiresAt as string | undefined) ?? null,
      // token NUNCA se expone al cliente
    };
  });

  return NextResponse.json({ invitaciones });
}

/**
 * POST /api/org/invitations
 * Genera una nueva invitación para la organización.
 * Body: { rol: RolObrasPro, email?: string }
 * Auth: header `Authorization: Bearer <idToken>`
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const idToken = authHeader.slice(7);

  let uid: string;
  let organizationId: string | undefined;
  let callerRole: string | undefined;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
    organizationId = decoded.organizationId as string | undefined;
    callerRole = decoded.role as string | undefined;
  } catch {
    return NextResponse.json({ error: "Token inválido" }, { status: 401 });
  }

  if (!organizationId) {
    return NextResponse.json(
      { error: "Sin organización activa" },
      { status: 403 },
    );
  }

  // Solo SUPER_ADMIN y ADMIN pueden invitar
  if (
    !callerRole ||
    !ROLES_PUEDEN_INVITAR.includes(callerRole as RolObrasPro)
  ) {
    // Fallback: verificar en DB en caso de que el claim no esté actualizado
    const orgSnap = await adminDb()
      .collection("organizaciones")
      .doc(organizationId)
      .get();
    if (!orgSnap.exists) {
      return NextResponse.json(
        { error: "Organización no encontrada" },
        { status: 404 },
      );
    }
    // Hogar canónico usuarios/, cae a users/ (legado) — mismo patrón que
    // AuthContext.tsx (auditoría ago-2026, unificación de identidad).
    let userDoc = await adminDb().collection("usuarios").doc(uid).get();
    if (!userDoc.exists) {
      userDoc = await adminDb().collection("users").doc(uid).get();
    }
    const dbRole = userDoc.data()?.role as string | undefined;
    if (!dbRole || !ROLES_PUEDEN_INVITAR.includes(dbRole as RolObrasPro)) {
      return NextResponse.json(
        { error: "Permisos insuficientes para invitar miembros" },
        { status: 403 },
      );
    }
  }

  try {
    const body = (await request.json()) as { rol?: string; email?: string };
    const { rol = "GERENTE_PROYECTO", email = "" } = body;

    // Validar que el rol sea uno de los roles permitidos para invitar
    if (!ROLES_PERMITIDOS.includes(rol as RolObrasPro)) {
      return NextResponse.json(
        {
          error: `Rol inválido. Valores aceptados: ${ROLES_PERMITIDOS.join(", ")}`,
        },
        { status: 400 },
      );
    }

    // Token criptográficamente seguro
    const arr = new Uint8Array(24);
    crypto.getRandomValues(arr);
    const token = Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const expiresAtIso = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const docRef = await adminDb().collection("invitaciones").add({
      organizationId,
      createdBy: uid,
      rol,
      email,
      token,
      estado: "pendiente",
      createdAt: new Date().toISOString(),
      expiresAt: expiresAtIso,
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const inviteUrl = `${baseUrl}/unirse?token=${token}`;

    let emailSent = false;
    if (email) {
      const { sendEmailInvitacion } =
        await import("@/lib/services/email/invitacion");

      // Obtener el nombre de la organización para el correo
      const orgDoc = await adminDb()
        .collection("organizaciones")
        .doc(organizationId)
        .get();
      const organizacionNombre = orgDoc.data()?.nombre || "la organización";

      const res = await sendEmailInvitacion({
        destinatario: email,
        organizacionNombre,
        link: inviteUrl,
        expiresAt: expiresAtIso,
      });
      emailSent = res.ok;
    }

    return NextResponse.json({
      id: docRef.id,
      inviteUrl,
      rol,
      email,
      emailSent,
    });
  } catch (error) {
    console.error("Error creando invitación:", error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
