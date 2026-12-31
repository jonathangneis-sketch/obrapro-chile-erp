"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";

interface ProfilePayload {
  displayName?: string;
  jobTitle?: string;
  biography?: string;
  photoURL?: string;
}

/** Quita caracteres de control y recorta al largo permitido. */
function limpiar(valor: unknown, max: number): string {
  if (typeof valor !== "string") return "";
  return valor.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").trim().slice(0, max);
}

/**
 * Actualiza el perfil del PROPIO usuario (el uid sale del ID token verificado,
 * nunca del payload). Los campos se acotan: el server action es invocable con
 * cualquier payload desde la consola, así que no se confía en los límites del
 * formulario. `photoURL` solo admite https.
 */
export async function updateUserProfileAction(
  idToken: string,
  payload: ProfilePayload
) {
  if (!idToken) throw new Error("No autorizado: Falta token de autenticación.");

  try {
    const decodedToken = await verificarIdToken(idToken);
    if (decodedToken.portal === true) {
      throw new Error("Esta sección no está disponible para cuentas del portal.");
    }
    if (esSesionAnonima(decodedToken)) {
      throw new Error(MENSAJE_SESION_ANONIMA);
    }
    const uid = decodedToken.uid;

    const authUpdates: { displayName?: string; photoURL?: string } = {};
    if (payload.displayName !== undefined) {
      authUpdates.displayName = limpiar(payload.displayName, 100);
    }
    if (payload.photoURL !== undefined) {
      const url = limpiar(payload.photoURL, 2048);
      if (!/^https:\/\//i.test(url)) {
        throw new Error("La URL de la foto debe ser https.");
      }
      authUpdates.photoURL = url;
    }

    if (Object.keys(authUpdates).length > 0) {
      await adminAuth().updateUser(uid, authUpdates);
    }

    const dbUpdates: { jobTitle?: string; biography?: string; displayName?: string } = {};
    if (payload.jobTitle !== undefined) {
      dbUpdates.jobTitle = limpiar(payload.jobTitle, 100);
    }
    if (payload.biography !== undefined) {
      dbUpdates.biography = limpiar(payload.biography, 500);
    }
    // El nombre también se guarda en el perfil: es lo que lee la UI cuando no
    // hay sesión de Firebase Auth a mano (p. ej. listados del equipo).
    if (authUpdates.displayName !== undefined) {
      dbUpdates.displayName = authUpdates.displayName;
    }

    if (Object.keys(dbUpdates).length > 0) {
      await adminDb()
        .collection("usuarios")
        .doc(uid)
        .set(dbUpdates, { merge: true });
    }

    return { success: true };
  } catch (error) {
    console.error("[updateUserProfileAction] Error:", error);
    throw new Error("No se pudo actualizar el perfil del usuario.");
  }
}
