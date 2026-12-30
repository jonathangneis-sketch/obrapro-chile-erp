import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { trabajaEnOtraEmpresa } from "@/lib/org/empresaActivaAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { getActivePlan } from "@/lib/services/planService";
import { verificarCupoUsuarios } from "@/lib/services/cupoUsuariosService";
import {
  esRolAplicacion,
  esRolTenancy,
  puedeOtorgarRol,
  resolverRolAplicacion,
  tenancyParaRolAplicacion,
} from "@/lib/auth/rolesOrg";
import {
  getRolAplicacionMiembro,
  registrarRolAplicacionSiFalta,
  setRolAplicacionMiembro,
} from "@/lib/repositories/RolesMiembrosAdminRepository";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  handleApiError,
  badRequest,
  forbidden,
  tooManyRequests,
} from "@/lib/infrastructure/apiError";

/**
 * POST /api/org/members/role
 * Body: { targetUid: string, rolAplicacion: RolObrasPro }
 *
 * Cambia el rol de un miembro de la organización del solicitante. Hasta sep-2026
 * no existía ninguna forma de hacerlo (había que remover y volver a invitar), y
 * el `/api/auth/claims` leía el rol de un documento que el propio usuario edita,
 * así que un cambio de rol hecho por un administrador lo podía deshacer el
 * afectado solo.
 *
 * Autorización (toda server-side, contra la membresía REAL, no el claim):
 *  - Solo owner, o editor con rol de administración (ADMIN/SUPER_ADMIN).
 *  - Nadie cambia su propio rol (evita auto-escalada y quedar sin dueño).
 *  - Solo un owner puede otorgar SUPER_ADMIN o modificar a otro owner.
 *  - El rol de tenancy se DERIVA del rol de aplicación (SUPER_ADMIN→owner,
 *    ITO/CLIENTE/SUBCONTRATISTA→lector, resto→editor): no se aceptan pares
 *    incoherentes.
 *
 * Efecto: actualiza `members`, el registro server-side del rol, `usuarios/{uid}`
 * (para la UI), los custom claims del afectado y revoca sus refresh tokens para
 * que el cambio rija de inmediato (vuelve a iniciar sesión).
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`org-role:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) return tooManyRequests(Math.ceil(rl.resetInMs / 1000));

  const ses = await verificarSesionStaff(request);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }
  const { uid, organizationId } = ses.sesion;

  let body: { targetUid?: unknown; rolAplicacion?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return badRequest("Body JSON inválido.");
  }
  const targetUid = typeof body.targetUid === "string" ? body.targetUid.trim() : "";
  if (!targetUid || targetUid.length > 128) return badRequest("targetUid es requerido.");
  if (!esRolAplicacion(body.rolAplicacion)) return badRequest("rolAplicacion inválido.");
  const nuevoRol = body.rolAplicacion;

  if (targetUid === uid) {
    return badRequest("No puedes cambiar tu propio rol.");
  }

  try {
    const orgRef = adminDb().collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) return badRequest("Organización no encontrada.");
    const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;

    const actor = { rolTenancy: members[uid], rolAplicacion: ses.sesion.rolAplicacion };
    const permiso = puedeOtorgarRol(actor, nuevoRol);
    if (!permiso.ok) return forbidden(permiso.motivo);

    const tenancyActual = members[targetUid];
    if (!esRolTenancy(tenancyActual)) {
      return badRequest("El usuario no pertenece a esta organización.");
    }
    if (tenancyActual === "owner" && actor.rolTenancy !== "owner") {
      return forbidden("Solo un propietario puede modificar el rol de otro propietario.");
    }

    const nuevoTenancy = tenancyParaRolAplicacion(nuevoRol);

    // Rol actual efectivo (para la auditoría y para detectar "sin cambios").
    let rolActual: string | undefined;
    try {
      rolActual = await getRolAplicacionMiembro(organizationId, targetUid);
      if (!rolActual) {
        const uSnap = await adminDb().collection("usuarios").doc(targetUid).get();
        const perfil = uSnap.data();
        // El rol del perfil es el de la empresa activa: no vale para otra.
        if (!perfil?.organizationId || perfil.organizationId === organizationId) {
          rolActual = perfil?.rolAplicacion as string | undefined;
        }
      }
    } catch {
      rolActual = undefined;
    }
    const rolActualEfectivo = resolverRolAplicacion(tenancyActual, rolActual);
    if (rolActualEfectivo === nuevoRol && tenancyActual === nuevoTenancy) {
      // Deja registrado lo que el administrador acaba de confirmar: sin registro,
      // valdría lo que dijera un dato más antiguo.
      await registrarRolAplicacionSiFalta(organizationId, targetUid, nuevoRol);
      return NextResponse.json({ ok: true, sinCambios: true, rolAplicacion: nuevoRol });
    }

    // Un invitado de solo lectura no ocupa cupo del plan; al pasar a un rol que
    // escribe, sí. Sin este control se invitaría gratis como lector y luego se
    // promovería, saltándose el tope de usuarios internos.
    if (tenancyActual === "lector" && nuevoTenancy !== "lector") {
      const cupo = await verificarCupoUsuarios(organizationId, members, nuevoTenancy);
      if (!cupo.ok) {
        return NextResponse.json(
          { error: cupo.mensaje, code: "PLAN_LIMIT_REACHED" },
          { status: 403 },
        );
      }
    }

    // 1. Membresía (lo que hacen cumplir las Firestore Rules).
    await orgRef.update({ [`members.${targetUid}`]: nuevoTenancy });
    // 2. Registro server-side del rol (lo que lee /api/auth/claims).
    await setRolAplicacionMiembro(organizationId, targetUid, nuevoRol, uid);
    // 3-4. Perfil y claims describen la empresa ACTIVA: si la persona está
    // trabajando en otra, no se la mueve; tomará el rol nuevo al volver a esta.
    if (!(await trabajaEnOtraEmpresa(targetUid, organizationId))) {
      await adminDb()
        .collection("usuarios")
        .doc(targetUid)
        .set(
          { organizationId, rolAplicacion: nuevoRol, updatedAt: new Date().toISOString() },
          { merge: true },
        );
      const plan = await getActivePlan(organizationId);
      await adminAuth().setCustomUserClaims(targetUid, {
        organizationId,
        role: nuevoTenancy,
        rolAplicacion: nuevoRol,
        plan,
      });
    }
    // Sesiones revocadas siempre: puede quedar un token de esta empresa vigente.
    await adminAuth().revokeRefreshTokens(targetUid);

    await registrarAuditoria({
      organizationId,
      entidad: "membresia",
      entidadId: targetUid,
      accion: "rol_modificado",
      realizadoPor: uid,
      rolUsuario: members[uid],
      valorAnterior: { rolTenancy: tenancyActual, rolAplicacion: rolActualEfectivo },
      valorNuevo: { rolTenancy: nuevoTenancy, rolAplicacion: nuevoRol },
      motivo: `Rol de ${targetUid} cambiado de ${rolActualEfectivo} a ${nuevoRol}`,
      ipCliente: ip,
    });

    return NextResponse.json({
      ok: true,
      rolAplicacion: nuevoRol,
      rolTenancy: nuevoTenancy,
    });
  } catch (error) {
    return handleApiError("org/members/role", error, request);
  }
}
