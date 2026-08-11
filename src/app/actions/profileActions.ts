"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";

interface ProfilePayload {
  displayName?: string;
  jobTitle?: string;
  biography?: string;
  photoURL?: string;
}

export async function updateUserProfileAction(
  idToken: string,
  payload: ProfilePayload
) {
  if (!idToken) throw new Error("No autorizado: Falta token de autenticación.");

  try {
    const decodedToken = await adminAuth().verifyIdToken(idToken);
    const uid = decodedToken.uid;

    const authUpdates: any = {};
    if (payload.displayName !== undefined) {
      authUpdates.displayName = payload.displayName;
    }
    if (payload.photoURL !== undefined) {
      authUpdates.photoURL = payload.photoURL;
    }

    if (Object.keys(authUpdates).length > 0) {
      await adminAuth().updateUser(uid, authUpdates);
    }

    const dbUpdates: any = {};
    if (payload.jobTitle !== undefined) {
      dbUpdates.jobTitle = payload.jobTitle;
    }
    if (payload.biography !== undefined) {
      dbUpdates.biography = payload.biography;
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
