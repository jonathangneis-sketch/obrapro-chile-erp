import { limitarInvitacion } from "@/lib/security/limiteUsuario";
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
import { verificarCupoUsuarios } from "@/lib/services/cupoUsuariosService";
import {
  ROLES_PERMITIDOS_POR_TENANCY,
  puedeGestionarEquipo,
  puedeOtorgarRol,
  esRolInvitable,
  MENSAJE_ROL_SIN_PORTAL,
  type RolTenancy,
} from "@/lib/auth/rolesOrg";
import { motivoEmailNoVerificado } from "@/lib/auth/emailVerificado";

// ── Zod Schema para Validación ────────────────────────────────────────────────
import { z } from "zod";
import {
  enlaceInvitacion,
  vencimientoInvitacion,
} from "@/lib/auth/enlaceInvitacion";

const InviteBodySchema = z
  .object({
    idToken: z.string().min(1, "Falta idToken").max(4096),
    email: z
      .string()
      .email("Formato de email inválido")
      .max(254)
      .transform((e) => e.toLowerCase().trim()),
    rol: z.enum(["owner", "editor", "lector"]).default("editor"),
    rolAplicacion: z
      .enum([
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
      ])
      .optional(),
  })
  .transform((data) => ({
    ...data,
    rolAplicacion:
      data.rolAplicacion ||
      (data.rol === "owner"
        ? "SUPER_ADMIN"
        : data.rol === "lector"
          ? "CLIENTE"
          : "ADMIN"),
  }));

/**
 * Quién puede invitar y qué rol puede otorgar: ver `@/lib/auth/rolesOrg`
 * (`puedeGestionarEquipo` / `puedeOtorgarRol`), la misma política que usan
 * /api/org/invitations, /api/org/remove y /api/org/members/role.
 *
 * ⚠ 2026-09-16 — techo de privilegio: solo un "owner" puede crear otro owner u
 * otorgar SUPER_ADMIN. ⚠ 2026-09-30 — además se exige rol de administración
 * (ADMIN/SUPER_ADMIN) para invitar: antes bastaba ser "editor" de tenancy, y
 * un JEFE_TERRENO o un BODEGUERO podía invitar gente con rol ADMIN.
 */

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
  const rl = await checkRateLimit(
    `invite:create:${ip}`,
    RATE_LIMIT_CONFIGS.AUTH,
  );
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  try {
    const rawBody = await request.json();

    // ── Validación de inputs (Zod) ─────────────────────────────────────────
    const parsedBody = InviteBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error: `Input inválido: ${parsedBody.error.issues.map((e) => e.message).join(", ")}`,
        },
        { status: 400 },
      );
    }
    const { idToken, email, rol, rolAplicacion } = parsedBody.data;

    // Cliente y Subcontratista no tienen portal: no se invitan.
    if (!esRolInvitable(rolAplicacion)) {
      return NextResponse.json({ error: MENSAJE_ROL_SIN_PORTAL }, { status: 400 });
    }

    // ── 1. Verificar token y obtener uid + organizationId del claim ──────
    let uid: string;
    let organizationId: string | undefined;
    let rolAplicacionActor: string | undefined;
    let emailActor: string | undefined;
    try {
      // checkRevoked = true: invitar gente es una operación sensible; una sesión
      // revocada (despido, robo) no debe poder seguir invitando.
      const decoded = await adminAuth().verifyIdToken(idToken, true);
      if (decoded.portal === true) {
        return forbidden("Esta cuenta no puede gestionar el equipo.");
      }
      const emailNoVerificado = motivoEmailNoVerificado(decoded);
      if (emailNoVerificado) return forbidden(emailNoVerificado);
      uid = decoded.uid;
      organizationId = decoded.organizationId as string | undefined;
      rolAplicacionActor = decoded.rolAplicacion as string | undefined;
      emailActor = decoded.email;
    } catch {
      return unauthorized("Token de sesión inválido o expirado");
    }

    if (!organizationId) {
      return forbidden("El usuario no tiene una organización activa");
    }

    // ── 2. Verificar membresía REAL (server-side) y política de equipo ─────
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
    const actor = {
      rolTenancy: rolSolicitante,
      rolAplicacion: rolAplicacionActor,
    };
    if (!rolSolicitante || !puedeGestionarEquipo(actor)) {
      return forbidden(
        "Solo un administrador de la organización puede invitar miembros",
      );
    }

    // ── 2b. Coherencia y techo de privilegio del rol pedido ────────────────
    const permitidosParaTenancy =
      ROLES_PERMITIDOS_POR_TENANCY[rol as RolTenancy];
    if (!permitidosParaTenancy.includes(rolAplicacion)) {
      return badRequest(
        `El rol ${rolAplicacion} no es compatible con el acceso "${rol}".`,
      );
    }
    const permiso = puedeOtorgarRol(actor, rolAplicacion);
    if (!permiso.ok) return forbidden(permiso.motivo);
    if (rol === "owner" && rolSolicitante !== "owner") {
      return forbidden("Solo un owner puede invitar a alguien con rol owner");
    }

    // ── 3. Verificar que no se supere el límite de usuarios del plan ──────
    const cupo = await verificarCupoUsuarios(organizationId, members, rol);
    if (!cupo.ok) {
      return NextResponse.json(
        { error: cupo.mensaje, code: "PLAN_LIMIT_REACHED" },
        { status: 403 },
      );
    }

    const tope = await limitarInvitacion(organizationId, email);
    if (tope) return tope;

    // ── 4. Crear la invitación con token UUID y expiración a 7 días ──────
    const token = randomUUID();
    const expiresAt = vencimientoInvitacion();
    const invRef = adminDb().collection("invitaciones").doc();
    await invRef.set({
      id: invRef.id,
      organizationId,
      organizacionNombre: (orgData.nombre as string) ?? "Organización",
      // SEC-02: el correo (ya en minúsculas y sin espacios) se guarda con los
      // dos nombres; `/api/org/join` exige que quien canjea tenga ese correo.
      email,
      emailInvitado: email,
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
    const link = enlaceInvitacion(request, token);

    // ── 5. Enviar email de invitación (no-fatal) ─────────────────────────
    const emailResult = await sendEmailInvitacion({
      destinatario: email,
      // Las respuestas del invitado le llegan a quien lo invitó.
      responderA: emailActor,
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
