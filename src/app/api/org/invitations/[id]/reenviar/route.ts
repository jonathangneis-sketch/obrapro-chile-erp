import { limitarInvitacion } from "@/lib/security/limiteUsuario";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaffPorIdToken } from "@/lib/auth/apiSession";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { verificarCupoUsuarios } from "@/lib/services/cupoUsuariosService";
import { sendEmailInvitacion } from "@/lib/services/email/invitacion";
import {
  normalizarRolesInvitacion,
  puedeGestionarEquipo,
  puedeOtorgarRol,
} from "@/lib/auth/rolesOrg";
import { invitacionVigente } from "@/lib/auth/cupoEquipo";
import {
  enlaceInvitacion,
  vencimientoInvitacion,
} from "@/lib/auth/enlaceInvitacion";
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
 * POST /api/org/invitations/[id]/reenviar
 *
 * Acciones sobre una invitación PENDIENTE, para la pantalla Configuración →
 * Equipo:
 *   · `{ accion: "reenviar" }` — vuelve a mandar el correo de invitación.
 *     Exige que la invitación tenga correo (400 si no).
 *   · `{ accion: "enlace" }`   — devuelve el enlace para que el administrador
 *     lo copie y lo comparta por otro medio. También exige correo (400 si no):
 *     el enlace de una invitación sin correo no se puede canjear (SEC-02).
 *
 * Auth: header `Authorization: Bearer <idToken>`; misma verificación que
 * `GET/POST /api/org/invitations` (`verificarSesionStaffPorIdToken`: token con
 * revocación, sin cuentas de portal, correo verificado). El `organizationId`
 * sale del token, nunca del cuerpo ni de la URL. Autorización: membresía REAL
 * en `organizaciones/{id}.members` + `puedeGestionarEquipo`, y además el mismo
 * techo de privilegio que al crear (`puedeOtorgarRol`; una invitación de
 * dueño solo la renueva un dueño): renovar una invitación equivale a volver a
 * ofrecer ese rol.
 *
 * Rate limit: 10 req/min por IP (perfil AUTH, como crear y revocar).
 *
 * ── Vigencia: se renueva SIEMPRE ─────────────────────────────────────────────
 * Cada reenvío o copia del enlace deja la invitación vigente por 7 días desde
 * ahora (mismo plazo que al crearla). Si se renovara solo al estar vencida, un
 * correo reenviado el día 6 diría «válido hasta mañana» y el enlace copiado
 * podría morir antes de que el invitado lo abra; el administrador que reenvía
 * quiere que funcione. Queda auditado.
 * Si la invitación ya estaba VENCIDA, al renovarla vuelve a ocupar un lugar del
 * plan (las vencidas no cuentan), así que antes se revisa el cupo. Una vigente
 * ya está contada y no se vuelve a revisar (se contaría dos veces).
 *
 * El token se lee del documento solo para armar el enlace; nunca se devuelve
 * suelto, y la acción `reenviar` no devuelve ni el enlace.
 */

type Accion = "reenviar" | "enlace";

const ID_VALIDO = /^[A-Za-z0-9_-]{1,128}$/;

/** Misma verificación del header Bearer que `/api/org/invitations`. */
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

function noEncontrada(): NextResponse {
  return NextResponse.json(
    { error: "Invitación no encontrada" },
    { status: 404 },
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(
    `invitations:reenviar:${ip}`,
    RATE_LIMIT_CONFIGS.AUTH,
  );
  if (!rl.allowed) {
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
  }

  const auth = await verifyBearer(request);
  if (!auth.ok) return auth.response;
  const { uid, organizationId } = auth;

  const { id } = await params;
  if (typeof id !== "string" || !ID_VALIDO.test(id)) {
    return badRequest("Invitación inválida");
  }

  let accion: Accion;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return badRequest("Body JSON inválido");
    }
    const pedida = (parsed as Record<string, unknown>).accion;
    if (pedida !== "reenviar" && pedida !== "enlace") {
      return badRequest('Acción inválida. Valores aceptados: "reenviar", "enlace".');
    }
    accion = pedida;
  } catch {
    return badRequest("Body JSON inválido");
  }

  try {
    // ── Membresía real + rol de administración ─────────────────────────────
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
    const orgData = orgSnap.data() ?? {};
    const members = (orgData.members ?? {}) as Record<string, string>;
    const actor = {
      rolTenancy: members[uid],
      rolAplicacion: auth.rolAplicacion,
    };
    if (!members[uid] || !puedeGestionarEquipo(actor)) {
      return forbidden(
        "Solo un administrador de la organización puede reenviar invitaciones",
      );
    }

    // ── La invitación ──────────────────────────────────────────────────────
    const invRef = adminDb().collection("invitaciones").doc(id);
    const invSnap = await invRef.get();
    if (!invSnap.exists) return noEncontrada();
    const inv = (invSnap.data() ?? {}) as Record<string, unknown>;

    // Otra organización: se responde igual que si no existiera (404), para no
    // confirmar que ese id existe en otra empresa (IDOR / enumeración).
    if (inv.organizationId !== organizationId) return noEncontrada();

    const estadoActual = typeof inv.estado === "string" ? inv.estado : "";
    if (
      estadoActual !== "pendiente" ||
      inv.aceptadaEn !== undefined ||
      inv.canceladaEn !== undefined
    ) {
      return NextResponse.json(
        {
          error:
            "Esta invitación ya no está pendiente (fue aceptada o revocada). Si hace falta, crea una nueva.",
        },
        { status: 409 },
      );
    }

    const { rolTenancy, rolAplicacion } = normalizarRolesInvitacion(inv);
    const permiso = puedeOtorgarRol(actor, rolAplicacion);
    if (!permiso.ok) return forbidden(permiso.motivo);
    if (rolTenancy === "owner" && members[uid] !== "owner") {
      return forbidden(
        "Solo un owner puede reenviar una invitación con rol owner",
      );
    }

    const token = typeof inv.token === "string" ? inv.token : "";
    if (!token) {
      return NextResponse.json(
        {
          error:
            "Esta invitación no tiene enlace. Revócala y crea una nueva.",
        },
        { status: 409 },
      );
    }

    // `||` y no `??`: las invitaciones de enlace genérico (legado) guardaban `email: ""`.
    const email = String(inv.email || inv.emailInvitado || "")
      .trim()
      .toLowerCase();
    // Sin correo no hay a quién reenviar, y el enlace tampoco sirve: desde
    // SEC-02 `/api/org/join` rechaza las invitaciones que no traen correo.
    // Se corta antes de renovar nada.
    if (!email) {
      return badRequest(
        accion === "reenviar"
          ? "Esta invitación no tiene correo, así que no se puede reenviar. Crea una invitación nueva con el correo de la persona (“Reenviar con correo”)."
          : "Esta invitación no tiene correo y su enlace ya no funciona. Crea una invitación nueva con el correo de la persona (“Reenviar con correo”).",
      );
    }

    // ── Cupo: solo si estaba vencida (ver comentario de cabecera) ──────────
    const estabaVencida = !invitacionVigente(inv);
    if (estabaVencida) {
      const cupo = await verificarCupoUsuarios(organizationId, members, rolTenancy);
      if (!cupo.ok) {
        return NextResponse.json(
          { error: cupo.mensaje, code: "PLAN_LIMIT_REACHED" },
          { status: 403 },
        );
      }
    }

    if (accion === "reenviar") {
      const tope = await limitarInvitacion(organizationId, email);
      if (tope) return tope;
    }

    // ── Renovar vigencia ───────────────────────────────────────────────────
    const ahora = new Date();
    const expiresAt = vencimientoInvitacion(ahora.getTime());
    await invRef.update({
      expiresAt,
      renovadaEn: ahora.toISOString(),
      renovadaPor: uid,
    });

    const link = enlaceInvitacion(request, token);

    let emailEnviado: boolean | undefined;
    if (accion === "reenviar") {
      const organizacionNombre =
        (typeof inv.organizacionNombre === "string" && inv.organizacionNombre) ||
        (orgData.nombre as string | undefined) ||
        "la organización";
      const res = await sendEmailInvitacion({
        destinatario: email,
        // Las respuestas del invitado le llegan a quien lo invitó.
        responderA: auth.email,
        organizacionNombre,
        link,
        expiresAt,
      });
      emailEnviado = res.ok;
    }

    await registrarAuditoria({
      organizationId,
      entidad: "invitacion",
      entidadId: id,
      accion: accion === "reenviar" ? "reenviada" : "enlace_copiado",
      realizadoPor: uid,
      rolUsuario: members[uid],
      valorAnterior: { expiresAt: inv.expiresAt ?? null, vencida: estabaVencida },
      valorNuevo: {
        expiresAt,
        ...(accion === "reenviar" ? { emailEnviado } : {}),
      },
      motivo:
        accion === "reenviar"
          ? `Reenvío de invitación a ${email}`
          : "Enlace de invitación copiado por un administrador",
      ipCliente: ip,
    });

    return NextResponse.json({
      ok: true,
      id,
      accion,
      expiresAt,
      renovada: true,
      ...(accion === "enlace" ? { inviteUrl: link } : { emailEnviado }),
    });
  } catch (error) {
    return handleApiError("invitations/reenviar", error, request);
  }
}
