"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { FieldValue } from "firebase-admin/firestore";
import type { Geocerca, QRToken } from "@/types/asistencia";
import { orgPersonalId } from "@/types/organizacion";
import { denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";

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

  const decodedToken = await verificarIdToken(idToken);

  if (decodedToken.portal === true) {
    throw new Error("Esta sección no está disponible para cuentas del portal.");
  }

  if (esSesionAnonima(decodedToken)) {
    throw new Error(MENSAJE_SESION_ANONIMA);
  }

  if (decodedToken.role === "lector") {
    throw new Error("No autorizado: tu rol es de solo lectura.");
  }

  // El QR se genera desde Recursos Humanos: mismos roles que la pantalla.
  if (
    denyIfSinEscritura(
      {
        role: decodedToken.role as string | undefined,
        rolAplicacion: decodedToken.rolAplicacion as string | undefined,
        organizationId: decodedToken.organizationId as string | undefined,
      },
      "rrhh",
    )
  ) {
    throw new Error("No autorizado: tu rol no puede generar códigos QR de asistencia.");
  }

  // La organización autorizada es la del claim; un usuario legacy sin claim
  // solo puede operar sobre su organización personal (org_{uid}). Antes, sin
  // claim, se aceptaba CUALQUIER organizationId enviado por el cliente.
  const orgAutorizada =
    (decodedToken.organizationId as string | undefined) ?? orgPersonalId(decodedToken.uid);
  if (orgAutorizada !== input.organizationId) {
    throw new Error("No autorizado para esta organización");
  }

  // La obra también tiene que ser de la organización. Antes se aceptaba
  // cualquier proyectoId: un QR de la empresa A podía quedar atado a una obra
  // de la empresa B y las marcas llegaban con un proyecto ajeno.
  if (typeof input.proyectoId !== "string" || !input.proyectoId.trim()) {
    throw new Error("Falta la obra del código QR.");
  }
  const proyectoSnap = await adminDb().collection("proyectos").doc(input.proyectoId).get();
  if (!proyectoSnap.exists || proyectoSnap.data()?.organizationId !== orgAutorizada) {
    throw new Error("No autorizado: la obra no pertenece a tu organización.");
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
