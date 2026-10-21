import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { handleApiError, tooManyRequests } from "@/lib/infrastructure/apiError";
import { getActivePlan } from "@/lib/services/planService";
import { normalizarRolesInvitacion } from "@/lib/auth/rolesOrg";
import { motivoEmailNoVerificado } from "@/lib/auth/emailVerificado";
import { setRolAplicacionMiembro } from "@/lib/repositories/RolesMiembrosAdminRepository";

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

    // Verificar que el usuario que canjea es quien recibió la invitación.
    // `emailInvitado` puede no estar en invitaciones muy antiguas (legado):
    // en ese caso se permite pero se deja constancia en auditoría.
    if (inv.emailInvitado) {
      const emailInvitado = (inv.emailInvitado as string).trim().toLowerCase();
      const emailActual = (emailUsuario ?? "").trim().toLowerCase();
      if (!emailActual || emailActual !== emailInvitado) {
        return NextResponse.json(
          { error: "Esta invitación fue enviada a otra dirección de correo." },
          { status: 403 },
        );
      }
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
        rolAplicacion, // RolObrasPro: para UI y PERMISSIONS map
        email: emailUsuario ?? FieldValue.delete(),
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );

    await batch.commit();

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
