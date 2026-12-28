/**
 * Empresa ACTIVA de un usuario que puede pertenecer a varias (solo servidor).
 *
 * La membresía vive en `organizaciones/{orgId}.members` y el rol por empresa en
 * `roles_miembros/{orgId}_{uid}`. `usuarios/{uid}` y los custom claims describen
 * solo la empresa en la que la persona está trabajando AHORA: es lo que
 * AuthContext lee en cada carga.
 */
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";

/**
 * Deja `organizationId` como empresa activa, con el rol que la persona tiene en
 * ESA empresa. Quien llama debe haber verificado antes la membresía.
 *
 * Si la persona solo tiene el perfil legado `users/{uid}`, se actualiza ese:
 * crear uno canónico a medias ocultaría sus demás datos.
 */
export async function guardarEmpresaActiva(
  uid: string,
  organizationId: string,
  rolAplicacion: string,
): Promise<void> {
  const canonico = adminDb().collection("usuarios").doc(uid);
  const legado = adminDb().collection("users").doc(uid);
  const usarLegado =
    !(await canonico.get()).exists && (await legado.get()).exists;
  await (usarLegado ? legado : canonico).set(
    { organizationId, rolAplicacion, updatedAt: new Date().toISOString() },
    { merge: true },
  );
}

/**
 * ¿Está la persona trabajando en OTRA empresa distinta de `organizationId`?
 *
 * Exige que coincidan el perfil y los claims. Ante cualquier duda o error
 * responde `false`: quien llama aplica entonces el cierre completo de sesión,
 * que es lo seguro al quitar permisos.
 */
export async function trabajaEnOtraEmpresa(
  uid: string,
  organizationId: string,
): Promise<boolean> {
  try {
    const canonico = await adminDb().collection("usuarios").doc(uid).get();
    const perfil = canonico.exists
      ? canonico
      : await adminDb().collection("users").doc(uid).get();
    const enPerfil = perfil.data()?.organizationId;
    const enClaims = (await adminAuth().getUser(uid)).customClaims
      ?.organizationId;
    return (
      typeof enPerfil === "string" &&
      enPerfil !== "" &&
      enPerfil === enClaims &&
      enPerfil !== organizationId
    );
  } catch {
    return false;
  }
}
