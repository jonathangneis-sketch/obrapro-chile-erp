import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { sendEmailInvitacion } from "@/lib/services/email/invitacion";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";

const ROLES_VALIDOS = new Set(["owner", "editor", "lector"]);
// Roles granulares de aplicación (RolObrasPro) válidos para invitación
const ROLES_APLICACION_VALIDOS = new Set([
  "SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "JEFE_TERRENO",
  "PRESUPUESTADOR", "RRHH", "CONTADOR", "BODEGUERO",
  "ITO", "CLIENTE", "SUBCONTRATISTA",
]);
// Quién puede invitar: owner y editor. El lector es de solo lectura.
const ROLES_QUE_INVITAN = new Set(["owner", "editor"]);
const DIAS_VALIDEZ = 7;

/**
 * POST /api/org/invite
 *
 * Crea una invitación a la organización del usuario que la solicita. El
 * `organizationId` se toma del CLAIM verificado del token, nunca del cliente:
 * un usuario solo puede invitar a SU propia organización.
 *
 * Solo owner/editor pueden invitar (se verifica contra members server-side).
 *
 * Body: { idToken: string, email: string, rol?: "owner"|"editor"|"lector", rolAplicacion?: RolObrasPro }
 * Devuelve: { ok, invId, token, link, expiresAt }
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      idToken?: string;
      email?: string;
      rol?: string;
      rolAplicacion?: string;
    };
    const { idToken, email } = body;
    const rol = body.rol ?? "editor";
    // rolAplicacion por defecto: mapea desde rol de tenancy
    const rolAplicacion =
      body.rolAplicacion ??
      (rol === "owner" ? "SUPER_ADMIN" : rol === "lector" ? "CLIENTE" : "ADMIN");

    if (!idToken || !email) {
      return NextResponse.json(
        { error: "Faltan parámetros requeridos" },
        { status: 400 },
      );
    }
    if (!ROLES_VALIDOS.has(rol)) {
      return NextResponse.json({ error: "Rol inválido" }, { status: 400 });
    }
    if (!ROLES_APLICACION_VALIDOS.has(rolAplicacion)) {
      return NextResponse.json({ error: "rolAplicacion inválido" }, { status: 400 });
    }

    // 1. Verificar token y obtener uid + organizationId del claim.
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
        { error: "El usuario no tiene una organización activa" },
        { status: 403 },
      );
    }

    // 2. Verificar que quien invita sea owner/editor de esa organización.
    const orgRef = adminDb().collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) {
      return NextResponse.json(
        { error: "Organización no encontrada" },
        { status: 404 },
      );
    }
    const orgData = orgSnap.data() ?? {};
    const members = (orgData.members ?? {}) as Record<string, string>;
    const rolSolicitante = members[uid];
    if (!rolSolicitante || !ROLES_QUE_INVITAN.has(rolSolicitante)) {
      return NextResponse.json(
        { error: "No autorizado: solo owner o editor pueden invitar" },
        { status: 403 },
      );
    }

    // 3. Crear la invitación con token UUID y expiración a 7 días.
    const token = randomUUID();
    const expiresAt = new Date(
      Date.now() + DIAS_VALIDEZ * 24 * 60 * 60 * 1000,
    ).toISOString();
    const invRef = adminDb().collection("invitaciones").doc();
    await invRef.set({
      id: invRef.id,
      organizationId,
      organizacionNombre: (orgData.nombre as string) ?? "Organización",
      email: email.trim().toLowerCase(),
      rol,
      rolAplicacion, // guardado para asignarlo al aceptar la invitación
      token,
      estado: "pendiente",
      creadoPor: uid,
      creadoEn: new Date().toISOString(),
      expiresAt,
    });

    // Escribir rolAplicacion en usuarios/{uid del invitado} si ya existe en Firestore.
    // (Si el invitado aún no tiene cuenta, se asigna al aceptar en /api/org/join)
    try {
      const existingUsers = await adminDb()
        .collection("usuarios")
        .where("email", "==", email.trim().toLowerCase())
        .limit(1)
        .get();
      if (!existingUsers.empty) {
        const existingUserRef = existingUsers.docs[0].ref;
        await existingUserRef.set(
          { rolAplicacion, organizationId },
          { merge: true },
        );
      }
    } catch {
      // No-fatal: el rolAplicacion se asignará al aceptar la invitación
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL ?? request.headers.get("origin") ?? "";
    const link = `${origin}/unirse?token=${token}`;

    // Enviar email de invitación vía Resend (no-fatal: si falla, el link igual se devuelve).
    const emailResult = await sendEmailInvitacion({
      destinatario: email.trim().toLowerCase(),
      organizacionNombre: (orgData.nombre as string) ?? "Organización",
      link,
      expiresAt,
    });

    await registrarAuditoria({
      organizationId,
      entidad: "invitacion",
      entidadId: invRef.id,
      accion: "creada",
      realizadoPor: uid,
      rolUsuario: rolSolicitante,
      valorNuevo: { email: email.trim().toLowerCase(), rol, rolAplicacion },
      motivo: `Invitación a ${email.trim().toLowerCase()} con rol ${rol}`,
      ipCliente: getClientIp(request),
    });

    return NextResponse.json({
      ok: true,
      invId: invRef.id,
      token,
      link,
      expiresAt,
      emailEnviado: emailResult.ok,
    });
  } catch (error) {
    console.error("Error creando invitación:", error);
    return NextResponse.json(
      { error: "Error interno al crear la invitación" },
      { status: 500 },
    );
  }
}
