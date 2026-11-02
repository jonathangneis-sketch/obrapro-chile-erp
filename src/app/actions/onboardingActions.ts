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
    // 1. Verificar el token y extraer UID de forma segura en el servidor (con verificación de revocación)
    const decodedToken = await adminAuth().verifyIdToken(idToken, true);
    const uid = decodedToken.uid;

    const orgId = orgPersonalId(uid);
    const db = adminDb();

    // 2. Ejecutar las mutaciones en un batch atómico
    const batch = db.batch();

    // Referencias
    const orgRef = db.collection("organizaciones").doc(orgId);
    const userRef = db.collection("usuarios").doc(uid);

    /**
     * Documento de organización — **`merge: true`, siempre**.
     *
     * ⚠ Fix (oct-2026): antes era `batch.set(orgRef, {...})` SIN merge, que en
     * Firestore **reemplaza el documento completo**. El caso real que lo
     * dispara: el usuario se registra en `/login` (donde se guardan `rut` y
     * `tipoCuenta`), y después pasa por `/onboarding`. Al escribir sin merge,
     * el RUT de la empresa desaparecía.
     *
     * No es un campo cualquiera: el RUT de la organización es lo que exige el
     * SII para emitir DTE. Perderlo en el alta significa que la constructora
     * queda sin poder facturar y sin forma de recuperarlo sola.
     *
     * `members` además debe acumular: escribir `{[uid]: "owner"}` a secas
     * borraría a cualquier otro miembro si la organización ya fuera compartida.
     */
    const orgPrevia = await orgRef.get();
    const datosPrevios = orgPrevia.exists
      ? (orgPrevia.data() as Record<string, unknown>)
      : {};

    batch.set(
      orgRef,
      {
        ...datosPrevios,
        id: orgId,
        nombre: payload.nombreOrg,
        members: {
          ...((datosPrevios.members as Record<string, string>) ?? {}),
          [uid]: "owner",
        },
        creadoPor: datosPrevios.creadoPor ?? uid,
        creadoEn: datosPrevios.creadoEn ?? new Date().toISOString(),
        completadoEn: new Date().toISOString(),
        perfil: {
          ...((datosPrevios.perfil as Record<string, unknown>) ?? {}),
          actor: payload.actor,
          rol: payload.rol,
          volumen: payload.volumen,
          planSugerido: payload.planKey,
        },
      },
      { merge: true },
    );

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
