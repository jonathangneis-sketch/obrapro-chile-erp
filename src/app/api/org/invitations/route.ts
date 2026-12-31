import { limitarInvitacion } from "@/lib/security/limiteUsuario";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaffPorIdToken } from "@/lib/auth/apiSession";
import type { RolObrasPro } from "@/types/core";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { verificarCupoUsuarios } from "@/lib/services/cupoUsuariosService";
import {
  esRolAplicacion,
  esRolInvitable,
  MENSAJE_ROL_SIN_PORTAL,
  normalizarRolesInvitacion,
  puedeGestionarEquipo,
  puedeOtorgarRol,
  tenancyParaRolAplicacion,
} from "@/lib/auth/rolesOrg";
import { invitacionVigente } from "@/lib/auth/cupoEquipo";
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
import {
  enlaceInvitacion,
  vencimientoInvitacion,
} from "@/lib/auth/enlaceInvitacion";

const ROLES_PERMITIDOS: RolObrasPro[] = [
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "PRESUPUESTADOR",
  "RRHH",
  "CONTADOR",
  "BODEGUERO",
  "ITO",
];

/** RFC 5321 */
const EMAIL_REGEX = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{1,63}$/;

/** Limpia un string de caracteres de control y lo trunca al máximo permitido. */
function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
    .slice(0, maxLen)
    .trim();
}

/**
 * Extrae y verifica el Authorization Bearer token.
 * Retorna el uid y organizationId del claim si es válido.
 */
async function verifyBearer(
  request: NextRequest,
): Promise<
  | {
      ok: true;
      uid: string;
      organizationId: string;
      rolAplicacion: string | undefined;
      email?: string;
    }
  | { ok: false; response: NextResponse }
> {
  const authHeader = request.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, response: unauthorized() };
  }
  const idToken = authHeader.slice(7);
  const ses = await verificarSesionStaffPorIdToken(idToken);
  if (!ses.ok) {
    return {
      ok: false,
      response: NextResponse.json({ error: ses.error }, { status: ses.status }),
    };
  }
  if (!ses.sesion.organizationId) {
    return { ok: false, response: forbidden("Sin organización activa") };
  }
  return {
    ok: true,
    uid: ses.sesion.uid,
    organizationId: ses.sesion.organizationId,
    rolAplicacion: ses.sesion.rolAplicacion,
    email: ses.sesion.email,
  };
}

/**
 * GET /api/org/invitations
 * Lista invitaciones pendientes de la organización del usuario.
 * Auth: header `Authorization: Bearer <idToken>`
 * Rate limit: 30 req/min por IP
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`invitations:get:${ip}`, {
    ...RATE_LIMIT_CONFIGS.DEFAULT,
    maxRequests: 30,
  });
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  const auth = await verifyBearer(request);
  if (!auth.ok) return auth.response;
  const { uid, organizationId } = auth;

  try {
    // Verificar membresía real contra Firestore (doble check — el claim
    // puede estar levemente desactualizado si hubo un cambio de rol reciente)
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
      return forbidden("No perteneces a esta organización");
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
        email: ((v.email ?? v.emailInvitado) as string | undefined) ?? "",
        // `rol`: valor crudo (legado: RolObrasPro; nuevo: tenancy).
        // `rolAplicacion`: siempre un RolObrasPro real, normalizado.
        rol: (v.rol as string) ?? "ADMIN",
        rolAplicacion: normalizarRolesInvitacion(v).rolAplicacion,
        expiresAt: (v.expiresAt as string | undefined) ?? null,
        // Vencida: ya no se puede canjear ni ocupa cupo; la pantalla la marca
        // para que el administrador la reenvíe o la quite.
        vencida: !invitacionVigente(v),
        // token NUNCA se expone al cliente
      };
    });

    return NextResponse.json({ invitaciones });
  } catch (error) {
    return handleApiError("invitations/list", error, request);
  }
}

/**
 * POST /api/org/invitations
 * Genera una nueva invitación para la organización del solicitante.
 * Body: { rol: RolObrasPro, email?: string }   (`rolAplicacion` se acepta como alias)
 * Auth: header `Authorization: Bearer <idToken>`
 * Rate limit: 10 req/min por IP
 *
 * El `organizationId` sale del claim del token, nunca del body. Autorización:
 * membresía REAL en `organizaciones/{id}.members` + rol de administración
 * (`puedeGestionarEquipo`). ⚠ 2026-09-30: antes se leía el rol de
 * `usuarios/{uid}.role`, un documento que el propio usuario puede escribir — un
 * lector podía ponerse `role: "SUPER_ADMIN"` y entonces invitar gente; además esta
 * ruta no aplicaba el límite de usuarios del plan ni dejaba auditoría.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(
    `invitations:post:${ip}`,
    RATE_LIMIT_CONFIGS.AUTH,
  );
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  const auth = await verifyBearer(request);
  if (!auth.ok) return auth.response;
  const { uid, organizationId } = auth;

  try {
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
    const actor = {
      rolTenancy: members[uid],
      rolAplicacion: auth.rolAplicacion,
    };
    if (!members[uid] || !puedeGestionarEquipo(actor)) {
      return forbidden(
        "Solo un administrador de la organización puede invitar miembros",
      );
    }

    let rawBody: Record<string, unknown>;
    try {
      const parsed: unknown = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return badRequest("Body JSON inválido");
      }
      rawBody = parsed as Record<string, unknown>;
    } catch {
      return badRequest("Body JSON inválido");
    }
    const rolPedido =
      sanitizeString(rawBody.rolAplicacion, 30) ||
      sanitizeString(rawBody.rol, 30) ||
      "GERENTE_PROYECTO";
    const email = sanitizeString(rawBody.email, 254).toLowerCase();

    if (!esRolInvitable(rolPedido)) {
      return badRequest(MENSAJE_ROL_SIN_PORTAL);
    }
    if (
      !ROLES_PERMITIDOS.includes(rolPedido as RolObrasPro) ||
      !esRolAplicacion(rolPedido)
    ) {
      return badRequest(
        `Rol inválido. Valores aceptados: ${ROLES_PERMITIDOS.join(", ")}`,
      );
    }
    const rolAplicacion: RolObrasPro = rolPedido;
    const permiso = puedeOtorgarRol(actor, rolAplicacion);
    if (!permiso.ok) return forbidden(permiso.motivo);
    // SEC-02: toda invitación va atada al correo del invitado; `/api/org/join`
    // rechaza las que no lo traen (un enlace sin correo lo podría usar cualquiera).
    if (!email) {
      return badRequest(
        "Escribe el correo de la persona que vas a invitar: el enlace solo funciona con ese correo.",
      );
    }
    if (!EMAIL_REGEX.test(email)) {
      return badRequest("Formato de email inválido");
    }

    const cupo = await verificarCupoUsuarios(organizationId, members, tenancyParaRolAplicacion(rolAplicacion));
    if (!cupo.ok) {
      return NextResponse.json(
        { error: cupo.mensaje, code: "PLAN_LIMIT_REACHED" },
        { status: 403 },
      );
    }

    const tope = await limitarInvitacion(organizationId, email);
    if (tope) return tope;

    // Token criptográficamente seguro (48 chars hex = 192 bits de entropía)
    const arr = new Uint8Array(24);
    crypto.getRandomValues(arr);
    const token = Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const creadoEn = new Date().toISOString();
    const expiresAtIso = vencimientoInvitacion();
    const rolTenancy = tenancyParaRolAplicacion(rolAplicacion);
    const organizacionNombre =
      (orgData.nombre as string | undefined) || "la organización";

    // Mismo esquema que /api/org/invite: `rol` = tenancy, `rolAplicacion` = RolObrasPro.
    const docRef = await adminDb().collection("invitaciones").add({
      organizationId,
      organizacionNombre,
      createdBy: uid,
      creadoPor: uid,
      rol: rolTenancy,
      rolAplicacion,
      email,
      emailInvitado: email,
      token,
      estado: "pendiente",
      createdAt: creadoEn,
      creadoEn,
      expiresAt: expiresAtIso,
    });

    // Generar URL segura desde host real (no hardcoded localhost). Mismo
    // armado que el reenvío (`invitations/[id]/reenviar`).
    const inviteUrl = enlaceInvitacion(request, token);

    let emailSent = false;
    if (email) {
      const { sendEmailInvitacion } =
        await import("@/lib/services/email/invitacion");
      const res = await sendEmailInvitacion({
        destinatario: email,
        // Las respuestas del invitado le llegan a quien lo invitó.
        responderA: auth.email,
        organizacionNombre,
        link: inviteUrl,
        expiresAt: expiresAtIso,
      });
      emailSent = res.ok;
    }

    await registrarAuditoria({
      organizationId,
      entidad: "invitacion",
      entidadId: docRef.id,
      accion: "creada",
      realizadoPor: uid,
      rolUsuario: members[uid],
      valorNuevo: { email, rol: rolTenancy, rolAplicacion },
      motivo: `Invitación ${email ? `a ${email} ` : "(enlace genérico) "}con rol ${rolTenancy}/${rolAplicacion}`,
      ipCliente: ip,
    });

    return NextResponse.json({
      id: docRef.id,
      inviteUrl,
      // `rol` se conserva por compatibilidad con clientes previos: es el RolObrasPro.
      rol: rolAplicacion,
      rolAplicacion,
      rolTenancy,
      email,
      expiresAt: expiresAtIso,
      emailSent,
    });
  } catch (error) {
    return handleApiError("invitations/create", error, request);
  }
}
