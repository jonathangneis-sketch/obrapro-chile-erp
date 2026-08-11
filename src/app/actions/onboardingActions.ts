"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { orgPersonalId } from "@/types/organizacion";

interface OnboardingPayload {
  nombreOrg: string;
  actor: "persona_natural" | "empresa" | null;
  rol: "disenio" | "ejecucion" | null;
  volumen: "1-2" | "3-15" | "15+" | null;
  planKey: string;
}

/**
 * Server Action para procesar el onboarding de un nuevo usuario.
 * Escribe en las colecciones "organizaciones" y "usuarios" usando adminDb,
 * protegiendo las mutaciones del cliente.
 */
export async function createWorkspaceAction(
  idToken: string,
  payload: OnboardingPayload,
) {
  if (!idToken) throw new Error("No autorizado: Falta token de autenticación.");
  if (!payload.nombreOrg?.trim())
    throw new Error("El nombre de la organización es obligatorio.");

  try {
    // 1. Verificar el token y extraer UID de forma segura en el servidor
    const decodedToken = await adminAuth().verifyIdToken(idToken);
    const uid = decodedToken.uid;

    const orgId = orgPersonalId(uid);
    const db = adminDb();

    // 2. Ejecutar las mutaciones en un batch atómico
    const batch = db.batch();

    // Referencias
    const orgRef = db.collection("organizaciones").doc(orgId);
    const userRef = db.collection("usuarios").doc(uid);

    // Documento de organización
    batch.set(orgRef, {
      id: orgId,
      nombre: payload.nombreOrg,
      members: { [uid]: "owner" },
      creadoPor: uid,
      creadoEn: new Date().toISOString(),
      perfil: {
        actor: payload.actor,
        rol: payload.rol,
        volumen: payload.volumen,
        planSugerido: payload.planKey,
      },
    });

    // Documento de usuario
    batch.set(
      userRef,
      {
        organizationId: orgId,
        role: "SUPER_ADMIN",
        perfil: {
          actor: payload.actor,
          rol: payload.rol,
          volumen: payload.volumen,
        },
      },
      { merge: true },
    );

    // Ejecutar lote
    await batch.commit();

    return { success: true, orgId };
  } catch (error) {
    console.error("[createWorkspaceAction] Error al crear workspace:", error);
    throw new Error("Fallo interno al crear el espacio de trabajo.");
  }
}
