import { NextResponse } from "next/server";
import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "./emailVerificado";

/**
 * 403 si el token es de una sesión anónima. Para las rutas de personal que
 * verifican con `verifyRequestAuth` (que solo comprueba la firma) o con
 * `verifyIdToken` a secas. No usar en el marcaje por QR: ese flujo es anónimo.
 */
export function denyIfAnonimo(decoded: object | null | undefined): NextResponse | null {
  return esSesionAnonima(decoded)
    ? NextResponse.json({ error: MENSAJE_SESION_ANONIMA }, { status: 403 })
    : null;
}
