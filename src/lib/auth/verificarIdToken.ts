/**
 * Verifica un ID token exigiendo que la sesión no esté revocada (despido, robo
 * de equipo, «cerrar en todos lados»). Es lo que deben usar las rutas y las
 * acciones de servidor en vez de `adminAuth().verifyIdToken(token)`.
 *
 * Sin credenciales Admin (pruebas y desarrollo local) la revocación no se puede
 * consultar: se verifica solo el token, como antes.
 */
import { adminAuth } from "@/lib/firebaseAdmin";
import { hayCredencialesAdmin } from "@/lib/infrastructure/credencialesAdmin";
import { verificarTokenConRevocacion } from "@/lib/auth/verificacionRevocada";

export function verificarIdToken(idToken: string) {
  return hayCredencialesAdmin()
    ? verificarTokenConRevocacion(idToken)
    : adminAuth().verifyIdToken(idToken);
}
