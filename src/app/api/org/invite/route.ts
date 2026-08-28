import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { sendEmailInvitacion } from "@/lib/services/email/invitacion";
import { registrarAuditoria } from "@/lib/services/auditLogService";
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

// ── Constantes de validación ─────────────────────────────────────────────────

const ROLES_VALIDOS = new Set(["owner", "editor", "lector"]);

/** Roles granulares de aplicación (RolObrasPro) válidos para invitación */
const ROLES_APLICACION_VALIDOS = new Set([
  "SUPER_ADMIN",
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
]);

/** Quién puede invitar: owner y editor. El lector es de solo lectura. */
const ROLES_QUE_INVITAN = new Set(["owner", "editor"]);

const DIAS_VALIDEZ = 7;

/** RFC 5321 — max 254 chars, formato mínimo user@domain.tld */
const EMAIL_REGEX = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{1,63}$/;

// ── Helpers de sanitización ───────────────────────────────────────────────────

/** Limpia un string de caracteres de control y lo trunca al máximo permitido. */
function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  // Eliminar caracteres de control (NUL, BEL, DEL, etc.) excepto whitespace normal
  return value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").slice(0, maxLen).trim();
}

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
 *
 * Rate limit: 10 req/min por IP (mismo perfil que AUTH — crear invitaciones
 * es una acción poco frecuente en uso legítimo).
 */
export async function POST(request: NextRequest) {
  // ── Rate limiting ────────────────────────────────────────────────────────
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`invite:create:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  try {
    const rawBody = (await request.json()) as Record<string, unknown>;

    // ── Sanitización de inputs ───────────────────────────────────────────
    const idToken = sanitizeString(rawBody.idToken, 4096);
    const email = sanitizeString(rawBody.email, 254).toLowerCase();
    const rol = sanitizeString(rawBody.rol, 30) || "editor";
    const rolAplicacion =
      sanitizeString(rawBody.rolAplicacion, 30) ||
      (rol === "owner" ? "SUPER_ADMIN" : rol === "lector" ? "CLIENTE" : "ADMIN");

    // ── Validación de campos obligatorios ────────────────────────────────
    if (!idToken) {
      return badRequest("Falta idToken");
    }
    if (!email) {
      return badRequest("Falta email");
    }
    if (!EMAIL_REGEX.test(email)) {
      return badRequest("Formato de email inválido");
    }
    if (!ROLES_VALIDOS.has(rol)) {
      return badRequest(`Rol inválido. Valores aceptados: ${[...ROLES_VALIDOS].join(", ")}`);
    }
    if (!ROLES_APLICACION_VALIDOS.has(rolAplicacion)) {
      return badRequest(
        `rolAplicacion inválido. Valores aceptados: ${[...ROLES_APLICACION_VALIDOS].join(", ")}`,
      );
    }

    // ── 1. Verificar token y obtener uid + organizationId del claim ──────
    let uid: string;
    let organizationId: string | undefined;
    try {
      const decoded = await adminAuth().verifyIdToken(idToken);
      uid = decoded.uid;
      organizationId = decoded.organizationId as string | undefined;
    } catch {
      return unauthorized("Token de sesión inválido o expirado");
    }

    if (!organizationId) {
      return forbidden("El usuario no tiene una organización activa");
    }

    // ── 2. Verificar que quien invita sea owner/editor de esa organización ──
    const orgRef = adminDb().collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) {
      return NextResponse.json({ error: "Organización no encontrada" }, { status: 404 });
    }
    const orgData = orgSnap.data() ?? {};
    const members = (orgData.members ?? {}) as Record<string, string>;
    const rolSolicitante = members[uid];
    if (!rolSolicitante || !ROLES_QUE_INVITAN.has(rolSolicitante)) {
      return forbidden("Solo owner o editor pueden invitar miembros");
    }

    // ── 3. Crear la invitación con token UUID y expiración a 7 días ──────
    const token = randomUUID();
    const expiresAt = new Date(
      Date.now() + DIAS_VALIDEZ * 24 * 60 * 60 * 1000,
    ).toISOString();
    const invRef = adminDb().collection("invitaciones").doc();
    await invRef.set({
      id: invRef.id,
      organizationId,
      organizacionNombre: (orgData.nombre as string) ?? "Organización",
      email,
      rol,
      rolAplicacion,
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
        .where("email", "==", email)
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
      // No-fatal: el rolAplicacion se asignará al aceptar la invitación
    }

    // ── 4. Generar link de invitación ────────────────────────────────────
    // Usar NEXT_PUBLIC_APP_URL si está configurado; de lo contrario, derivar
    // desde los headers del request (evita links a localhost en producción).
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ??
      (() => {
        const host = request.headers.get("host") ?? "localhost:3000";
        const proto = request.headers.get("x-forwarded-proto") ?? "https";
        return `${proto}://${host}`;
      })();
    const link = `${appUrl}/unirse?token=${token}`;

    // ── 5. Enviar email de invitación (no-fatal) ─────────────────────────
    const emailResult = await sendEmailInvitacion({
      destinatario: email,
      organizacionNombre: (orgData.nombre as string) ?? "Organización",
      link,
      expiresAt,
    });

    // ── 6. Auditoría ─────────────────────────────────────────────────────
    await registrarAuditoria({
      organizationId,
      entidad: "invitacion",
      entidadId: invRef.id,
      accion: "creada",
      realizadoPor: uid,
      rolUsuario: rolSolicitante,
      valorNuevo: { email, rol, rolAplicacion },
      motivo: `Invitación a ${email} con rol ${rol}/${rolAplicacion}`,
      ipCliente: ip,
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
    return handleApiError("invite/create", error, request);
  }
}
