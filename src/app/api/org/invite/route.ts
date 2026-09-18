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
import { planLimits } from "@/types/billing";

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

/**
 * ⚠ CORREGIDO 2026-09-16 — auditoría de seguridad: `ROLES_QUE_INVITAN`
 * controla QUIÉN puede invitar, pero nada controlaba QUÉ rol podía otorgar
 * — un "editor" podía invitar a alguien con `rol: "owner"` o
 * `rolAplicacion: "SUPER_ADMIN"`, escalando privilegios en la organización
 * (un editor no debería poder crear un dueño). Techo: solo un "owner"
 * existente puede otorgar el rol "owner" o el rolAplicacion "SUPER_ADMIN" a
 * alguien nuevo.
 */
const ROL_APLICACION_TOPE_SOLO_OWNER = new Set(["SUPER_ADMIN"]);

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

    // ── 2b. Techo de privilegio: un editor no puede crear un owner ni
    //        otorgar SUPER_ADMIN — solo un owner existente puede. Sin este
    //        control, cualquier editor podía auto-promoverse invitando una
    //        cuenta propia con rol "owner"/"SUPER_ADMIN".
    if (rolSolicitante !== "owner") {
      if (rol === "owner") {
        return forbidden("Solo un owner puede invitar a alguien con rol owner");
      }
      if (ROL_APLICACION_TOPE_SOLO_OWNER.has(rolAplicacion)) {
        return forbidden("Solo un owner puede otorgar el rol SUPER_ADMIN");
      }
    }

    // ── 3. Verificar que no se supere el límite de usuarios del plan ──────
    const suscripcionSnap = await adminDb()
      .collection("subscriptions")
      .doc(organizationId)
      .get();
    const plan = (suscripcionSnap.data()?.plan as string) ?? "free";
    const limites = planLimits(plan);
    const miembrosActuales = Object.keys(members).length;
    // ⚠ AJUSTADO 18-sep-2026: sumar también las invitaciones PENDIENTES, no
    // solo miembros ya aceptados — si no, una organización puede mandar N
    // invitaciones antes de que se acepten y terminar con más miembros que
    // los que su plan permite en cuanto las acepten todas.
    const invitacionesPendientesSnap = await adminDb()
      .collection("invitaciones")
      .where("organizationId", "==", organizationId)
      .where("estado", "==", "pendiente")
      .get();
    const ocupados = miembrosActuales + invitacionesPendientesSnap.size;
    if (limites.maxUsuarios !== Infinity && ocupados >= limites.maxUsuarios) {
      return NextResponse.json(
        {
          error: `Tu plan "${plan}" permite un máximo de ${limites.maxUsuarios} usuario${
            limites.maxUsuarios === 1 ? "" : "s"
          } (miembros + invitaciones pendientes). Actualiza tu plan para agregar más miembros.`,
          code: "PLAN_LIMIT_REACHED",
        },
        { status: 403 },
      );
    }

    // ── 4. Crear la invitación con token UUID y expiración a 7 días ──────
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

    // ⚠ CORREGIDO 2026-09-16 — antes, si el email invitado ya tenía una
    // cuenta en Firestore, este bloque le sobrescribía `organizationId` y
    // `rolAplicacion` de inmediato, ANTES de que aceptara nada: bastaba con
    // conocer el correo de un usuario de OTRA organización para reasignarlo
    // a la propia. `/api/org/join` (paso 5, más abajo en el flujo de
    // aceptación) ya hace exactamente esta escritura, pero solo después de
    // que el invitado verifica su sesión y confirma el token de invitación
    // — ese es el único momento correcto para tocar su perfil. Se elimina el
    // adelanto: no cumplía ninguna función que /api/org/join no cumpliera ya
    // de forma segura.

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
