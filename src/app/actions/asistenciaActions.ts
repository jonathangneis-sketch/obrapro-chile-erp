"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { Geocerca, QRToken } from "@/types/asistencia";
import { orgPersonalId } from "@/types/organizacion";

export async function crearQRTokenAction(
  idToken: string,
  input: {
    organizationId: string;
    proyectoId: string;
    proyectoNombre: string;
    geocerca: Geocerca;
  }
): Promise<QRToken> {
  if (!idToken) {
    throw new Error("No autorizado: falta token de autenticación.");
  }

  const decodedToken = await adminAuth().verifyIdToken(idToken);

  if (decodedToken.portal === true) {
    throw new Error("Esta sección no está disponible para cuentas del portal.");
  }

  if (decodedToken.role === "lector") {
    throw new Error("No autorizado: tu rol es de solo lectura.");
  }

  // La organización autorizada es la del claim; un usuario legacy sin claim
  // solo puede operar sobre su organización personal (org_{uid}). Antes, sin
  // claim, se aceptaba CUALQUIER organizationId enviado por el cliente.
  const orgAutorizada =
    (decodedToken.organizationId as string | undefined) ?? orgPersonalId(decodedToken.uid);
  if (orgAutorizada !== input.organizationId) {
    throw new Error("No autorizado para esta organización");
  }

  const qrTokensCol = adminDb().collection("qr_tokens");

  // Revocar token anterior si existe
  const snapshot = await qrTokensCol
    .where("organizationId", "==", input.organizationId)
    .where("proyectoId", "==", input.proyectoId)
    .where("activo", "==", true)
    .limit(1)
    .get();

  if (!snapshot.empty) {
    await snapshot.docs[0].ref.update({ activo: false });
  }

  const token = crypto.randomUUID();
  const payload = {
    organizationId: input.organizationId,
    proyectoId: input.proyectoId,
    proyectoNombre: input.proyectoNombre,
    activo: true,
    geocerca: input.geocerca,
    creadoEn: FieldValue.serverTimestamp(),
    creadoPor: decodedToken.uid,
  };

  await qrTokensCol.doc(token).set({ token, ...payload });

  // Return a safe object since Firestore FieldValue cannot be sent to client
  return {
    token,
    ...payload,
    creadoEn: new Date() as unknown as QRToken["creadoEn"], // Mock for client type compatibility
  };
}
