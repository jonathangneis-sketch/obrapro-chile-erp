/**
 * OBRAPRO CHILE — Correo de un administrador de la organización (respaldo).
 *
 * Sirve cuando la organización no cargó ningún correo de RR.HH. y los avisos
 * (vencimientos, plazos) se quedarían sin destinatario. SERVER-ONLY (Admin SDK).
 *
 * Cómo se reconoce a un administrador (misma regla que `/api/org/members` y
 * `/api/auth/claims`, sin inventar colecciones):
 *  - Miembros: mapa `organizaciones/{id}.members` ({ uid: rolTenancy }). Un
 *    `lector` nunca es administrador, así que ni se consulta.
 *  - Rol de aplicación: `roles_miembros/{orgId}_{uid}` (fuente server-side) y,
 *    para miembros anteriores a ese registro, `usuarios/{uid}.rolAplicacion`;
 *    siempre acotado por el techo del tenancy (`resolverRolAplicacion`). Un
 *    `owner` sin rol registrado queda como SUPER_ADMIN.
 *  - Correo: Firebase Auth (fuente real; no se guarda en Firestore).
 *
 * Elección: UN solo administrador, el primero por orden alfabético de correo
 * (estable entre ejecuciones). No va en copia a todos: así no se multiplican los
 * correos con datos de trabajadores ni se complica el transporte.
 *
 * Privacidad: no escribe nada en logs que no sea el id de la organización.
 */
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { getRolAplicacionMiembro } from "@/lib/repositories/RolesMiembrosAdminRepository";
import { esRolTenancy, resolverRolAplicacion, type RolTenancy } from "@/lib/auth/rolesOrg";
import { parecidoACorreo } from "@/lib/services/email/destinatarioRrhh";

/** `getUsers` del Admin SDK admite 100 identificadores por llamada. */
const MAX_MIEMBROS = 100;

const ROLES_ADMIN: readonly string[] = ["SUPER_ADMIN", "ADMIN"];

async function rolEfectivo(orgId: string, uid: string, tenancy: RolTenancy): Promise<string> {
  let solicitado: string | undefined;
  try {
    solicitado = await getRolAplicacionMiembro(orgId, uid);
    if (!solicitado) {
      const u = await adminDb().collection("usuarios").doc(uid).get();
      const perfil = u.data();
      // El rol del perfil es el de la empresa activa: no vale para otra.
      if (!perfil?.organizationId || perfil.organizationId === orgId) {
        solicitado = perfil?.rolAplicacion as string | undefined;
      }
    }
  } catch {
    solicitado = undefined;
  }
  return resolverRolAplicacion(tenancy, solicitado);
}

/**
 * Correo (recortado) del administrador de la organización o `null` si no hay
 * ninguno con correo válido. Nunca lanza: ante un error devuelve `null`.
 *
 * @param members mapa `members` del documento de la organización.
 */
export async function correoAdministradorOrganizacion(
  orgId: string,
  members: unknown,
): Promise<string | null> {
  if (!members || typeof members !== "object") return null;
  const candidatos = Object.entries(members as Record<string, unknown>)
    .filter(([, t]) => esRolTenancy(t) && t !== "lector")
    .slice(0, MAX_MIEMBROS) as [string, RolTenancy][];
  if (candidatos.length === 0) return null;

  try {
    const roles = await Promise.all(candidatos.map(([uid, t]) => rolEfectivo(orgId, uid, t)));
    const uids = candidatos.filter((_, i) => ROLES_ADMIN.includes(roles[i])).map(([uid]) => uid);
    if (uids.length === 0) return null;

    const { users } = await adminAuth().getUsers(uids.map((uid) => ({ uid })));
    const correos = users
      .filter((u) => !u.disabled && parecidoACorreo(u.email))
      .map((u) => (u.email as string).trim())
      .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase(), "es-CL"));
    return correos[0] ?? null;
  } catch {
    console.error(`[adminOrganizacion] no se pudo buscar un administrador (org ${orgId})`);
    return null;
  }
}
