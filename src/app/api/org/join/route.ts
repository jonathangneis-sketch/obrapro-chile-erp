import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { conservarRolDeEmpresaActual } from "@/lib/org/empresaActivaAdmin";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { handleApiError, tooManyRequests } from "@/lib/infrastructure/apiError";
import { getActivePlan } from "@/lib/services/planService";
import { normalizarRolesInvitacion } from "@/lib/auth/rolesOrg";
import { contarCupoOcupado } from "@/lib/auth/cupoEquipo";
import { planLimits } from "@/types/billing";
import {
  emailVerificado,
  motivoEmailNoVerificado,
  proveedorToken,
} from "@/lib/auth/emailVerificado";
import { setRolAplicacionMiembro } from "@/lib/repositories/RolesMiembrosAdminRepository";

// Mensaje genérico para evitar enumeración de tokens.
const ERR_INVALID = { error: "Invitación inválida o expirada" } as const;

/** La invitación dejó de estar pendiente entre la lectura y la escritura. */
class InvitacionYaUsadaError extends Error {}
/** El usuario ya figura como miembro (carrera entre dos canjes). */
class YaEsMiembroError extends Error {}

/** Minúsculas y sin espacios: la forma única con la que se compara un correo. */
function normalizarCorreo(valor: unknown): string {
  return typeof valor === "string" ? valor.trim().toLowerCase() : "";
}

/**
 * POST /api/org/join
 *
 * Acepta una invitación: agrega al usuario autenticado como miembro de la
 * organización y le otorga el custom claim de tenancy con el RolObrasPro correcto.
 *
 * Flujo:
 *   1. Verifica el idToken → uid.
 *   2. Busca la invitación por token; valida estado=pendiente y no expirada.
 *      SEC-02: exige que el correo VERIFICADO de quien canjea sea el correo al
 *      que se envió la invitación; rechaza sesiones anónimas y las
 *      invitaciones sin correo (antiguas o de "enlace genérico").
 *   3. Agrega uid a organizaciones/{orgId}.members con el rol ObraPro.
 *   4. Marca la invitación como aceptada (en una transacción: el token solo se
 *      puede canjear una vez aunque lleguen dos solicitudes a la vez).
 *   5. Escribe usuarios/{uid}.organizationId + rolAplicacion, y el registro
 *      server-side del rol (`roles_miembros`, que el usuario no puede editar).
 *   6. Setea el custom claim { organizationId, role (tenancy), rolAplicacion, plan }.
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
    return tooManyRequests(Math.ceil(rl.resetInMs / 1000));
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
    let correoVerificado = false;
    try {
      const decoded = await adminAuth().verifyIdToken(idToken, true);
      /**
       * Una cuenta del Portal del Trabajador no puede unirse a una organización:
       * `setCustomUserClaims` REEMPLAZA el objeto completo de claims, así que
       * aceptar una invitación le borraría `portal`/`portalOrgId`/`trabajadorId`
       * y lo expulsaría de su portal (mismo hueco que cerró /api/auth/claims).
       */
      if (decoded.portal === true) {
        return NextResponse.json(
          {
            error:
              "Las cuentas del Portal del Trabajador no pueden unirse a una organización.",
          },
          { status: 403 },
        );
      }
      // Correo verificado (Parte C, punto 2): unirse a una organización es una
      // operación sensible; sin el correo confirmado no se concede membresía.
      const emailNoVerificado = motivoEmailNoVerificado(decoded);
      if (emailNoVerificado) {
        return NextResponse.json({ error: emailNoVerificado }, { status: 403 });
      }
      // SEC-02: el registro anónimo está abierto; una sesión anónima no tiene
      // correo y jamás debe poder canjear una invitación.
      if (proveedorToken(decoded) === "anonymous") {
        return NextResponse.json(
          {
            error:
              "Para aceptar la invitación inicia sesión con el correo al que fue enviada.",
          },
          { status: 403 },
        );
      }
      uid = decoded.uid;
      emailUsuario = decoded.email;
      correoVerificado = emailVerificado(decoded);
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

    // SEC-02: la invitación queda atada al correo al que se envió. Las rutas de
    // invitación escriben `email` y `emailInvitado` (mismo valor); las antiguas
    // solo tenían `email`. Se lee cualquiera de los dos, normalizado.
    //
    // Una invitación SIN correo (muy antigua, o de "enlace genérico") se rechaza:
    // cualquiera con el enlace —reenviado, filtrado, capturado— entraría a la
    // organización con el rol de la invitación. Hay que generar una nueva.
    const emailInvitado = normalizarCorreo(inv.emailInvitado ?? inv.email);
    if (!emailInvitado) {
      return NextResponse.json(
        {
          error:
            "Esta invitación no está asociada a un correo, por seguridad ya no se puede usar. Pide a tu administrador que te envíe una nueva.",
        },
        { status: 403 },
      );
    }
    const emailActual = normalizarCorreo(emailUsuario);
    // Además del correo, debe estar VERIFICADO: si no, bastaría registrarse con
    // el correo ajeno (sin confirmarlo) para canjear la invitación.
    if (!emailActual || !correoVerificado || emailActual !== emailInvitado) {
      return NextResponse.json(
        { error: "Esta invitación fue enviada a otra dirección de correo." },
        { status: 403 },
      );
    }

    const organizationId = inv.organizationId as string;

    // RBAC unificado: se normalizan los datos de la invitación (nuevos y
    // legados) a un par coherente { rolTenancy, rolAplicacion }. Antes se
    // estampaba `inv.rol` tal cual ("editor" no es un RolObrasPro) y el rol de
    // tenancy salía solo del rol de aplicación, ignorando lo que el invitador
    // eligió. `/api/auth/claims` degradaba esos valores en silencio después.
    const { rolTenancy, rolAplicacion } = normalizarRolesInvitacion(inv);

    // Verificar que la organización existe
    const orgRef = adminDb().collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) {
      return NextResponse.json(ERR_INVALID, { status: 404 });
    }

    // Quien ya es miembro no "se une" otra vez: hacerlo le reescribiría el rol de
    // tenancy (un owner que abre un enlace de su propia organización quedaría
    // degradado a editor).
    const miembrosActuales = (orgSnap.data()?.members ?? {}) as Record<
      string,
      string
    >;
    if (uid in miembrosActuales) {
      return NextResponse.json(
        { error: "Ya eres miembro de esta organización." },
        { status: 409 },
      );
    }

    // Quien invitó tiene que seguir en la organización con un rol que escribe.
    // Antes, un administrador que iban a expulsar se invitaba a su correo
    // personal y, ya expulsado, aceptaba su propia invitación y volvía a entrar.
    // Las invitaciones antiguas sin `creadoPor` siguen el camino de siempre.
    const invitador = typeof inv.creadoPor === "string" ? inv.creadoPor : null;
    if (invitador) {
      const rolInvitador = miembrosActuales[invitador];
      if (rolInvitador !== "owner" && rolInvitador !== "editor") {
        await invDoc.ref
          .update({ estado: "cancelada", canceladaEn: new Date().toISOString(), motivoCancelacion: "invitador_fuera" })
          .catch(() => {});
        return NextResponse.json(
          {
            error:
              "Esta invitación ya no es válida porque quien la envió ya no administra la empresa. Pide una nueva a un administrador.",
          },
          { status: 403 },
        );
      }
    }

    // El cupo se miraba solo al invitar: las invitaciones enviadas con un plan
    // mayor se aceptaban igual después de bajar de plan. Un invitado de solo
    // lectura no ocupa cupo (misma cuenta que la pantalla de Equipo).
    const maxUsuarios = planLimits(await getActivePlan(organizationId)).maxUsuarios;
    if (rolTenancy !== "lector" && contarCupoOcupado(Object.values(miembrosActuales), []) >= maxUsuarios) {
      return NextResponse.json(
        {
          error:
            "Esta empresa ya completó los usuarios de su plan. Pide a su administrador que libere un cupo o cambie de plan; tu invitación sigue disponible.",
        },
        { status: 403 },
      );
    }

    // El perfil pasará a describir la empresa nueva: se guarda antes el rol de la actual.
    await conservarRolDeEmpresaActual(uid, organizationId);

    // 3-5. Escritura atómica: membresía + marcar invitación + datos del usuario.
    // Es una TRANSACCIÓN que vuelve a leer la invitación: antes se leía
    // `pendiente` y se escribía después, así que dos solicitudes simultáneas con
    // el mismo token podían canjearlo las dos (SEC-02).
    try {
      await adminDb().runTransaction(async (tx) => {
        const invActual = await tx.get(invDoc.ref);
        if (!invActual.exists || invActual.data()?.estado !== "pendiente") {
          throw new InvitacionYaUsadaError();
        }
        const orgActual = await tx.get(orgRef);
        const miembros = (orgActual.data()?.members ?? {}) as Record<string, string>;
        if (uid in miembros) throw new YaEsMiembroError();

        // 3. Actualizar org.members con rolTenancy (owner/editor/lector = lo que Firestore Rules usa)
        tx.update(orgRef, { [`members.${uid}`]: rolTenancy });

        // 4. Marcar invitación como aceptada
        tx.update(invDoc.ref, {
          estado: "aceptada",
          aceptadaPor: uid,
          aceptadaEn: new Date().toISOString(),
        });

        // 5. Persistir en usuarios/{uid} (colección canónica) con ambos roles
        tx.set(
          adminDb().collection("usuarios").doc(uid),
          {
            organizationId,
            rolAplicacion, // RolObrasPro: para UI y PERMISSIONS map
            email: emailUsuario ?? FieldValue.delete(),
            updatedAt: new Date().toISOString(),
          },
          { merge: true },
        );
      });
    } catch (err) {
      if (err instanceof InvitacionYaUsadaError) {
        return NextResponse.json(ERR_INVALID, { status: 409 });
      }
      if (err instanceof YaEsMiembroError) {
        return NextResponse.json(
          { error: "Ya eres miembro de esta organización." },
          { status: 409 },
        );
      }
      throw err;
    }

    // Rol de aplicación en el registro server-side: el usuario no puede
    // reasignárselo editando `usuarios/{uid}` (ver RolesMiembrosAdminRepository).
    await setRolAplicacionMiembro(organizationId, uid, rolAplicacion, uid);

    // 6. Setear los custom claims en el JWT
    //    role          = rolTenancy  → Firestore Rules lo usa
    //    rolAplicacion = RolObrasPro → la UI (PERMISSIONS map) y las reglas de
    //                                  colecciones sensibles lo usan
    //    plan          = plan activo → candado comercial de módulos. Como
    //    `setCustomUserClaims` reemplaza el objeto entero, omitirlo dejaba al
    //    miembro sin claim de plan hasta el próximo /api/auth/claims.
    const plan = await getActivePlan(organizationId);
    await adminAuth().setCustomUserClaims(uid, {
      organizationId,
      role: rolTenancy,
      rolAplicacion,
      plan,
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
    return handleApiError("org/join", error, request);
  }
}
