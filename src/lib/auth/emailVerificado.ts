/**
 * Exigencia de correo verificado para el personal de empresa (Parte C, punto 2).
 *
 * ── Por qué se hace cumplir en el SERVIDOR ───────────────────────────────────
 * `DashboardShell.tsx` ya bloquea la interfaz cuando `user.emailVerified` es
 * falso, pero eso es cosmético: cualquiera puede pedir el ID token desde la
 * consola del navegador y llamar a `/api/rrhh/*` a mano. La comprobación que
 * cuenta es la del servidor, sobre el token verificado.
 *
 * ── Sesiones anónimas (31-dic-2026) ──────────────────────────────────────────
 * Antes quedaban exentas («no tienen correo que verificar») y así una sesión
 * anónima —que cualquiera abre con la clave pública de Firebase— pasaba por
 * personal de empresa. Las rutas de personal las RECHAZAN. El marcaje por QR
 * (`/api/asistencia/marcar`), su único uso legítimo, no pasa por aquí.
 *
 * ── Excepción de Google ──────────────────────────────────────────────────────
 * Las cuentas creadas con Google ya vienen con el correo verificado por el
 * proveedor (`email_verified: true` en el token), así que la regla general las
 * deja pasar sin un caso especial. La excepción explícita es para el modo demo
 * y para no romper cuentas legacy cuyo proveedor es Google pero cuyo claim no
 * llegara a traer el flag.
 */

/** ¿El token trae el correo verificado? */
export function emailVerificado(decoded: {
  email_verified?: unknown;
}): boolean {
  return decoded.email_verified === true;
}

/** Proveedor de identidad del token (`password`, `google.com`, `anonymous`…). */
export function proveedorToken(decoded: {
  firebase?: { sign_in_provider?: unknown };
}): string {
  const p = decoded.firebase?.sign_in_provider;
  return typeof p === "string" ? p : "";
}

/** ¿Es una sesión anónima de Firebase (invitado o marcaje por QR)? */
export function esSesionAnonima(decoded: object | null | undefined): boolean {
  return !!decoded && proveedorToken(decoded as Parameters<typeof proveedorToken>[0]) === "anonymous";
}

export const MENSAJE_SESION_ANONIMA =
  "Esta sección requiere una cuenta registrada: una sesión de invitado no tiene acceso.";

/**
 * ¿Se debe EXIGIR correo verificado a esta sesión?
 *
 * No se exige:
 *   · a las cuentas de Google (ya vienen verificadas);
 *   · a las cuentas del Portal del Trabajador (identidad aparte, con su propio
 *     control en `verificarSesionPortal`).
 *
 * Se exige a todo lo demás: cuentas con correo y contraseña que no hayan
 * confirmado el correo (y las anónimas, que nunca podrán cumplirlo).
 */
export function debeExigirEmailVerificado(decoded: {
  email_verified?: unknown;
  portal?: unknown;
  firebase?: { sign_in_provider?: unknown };
}): boolean {
  if (decoded.portal === true) return false;
  return proveedorToken(decoded) !== "google.com";
}

/**
 * Resultado de la comprobación para las rutas: `null` = pasa; si no, un mensaje
 * de error listo para responder 403.
 */
export function motivoEmailNoVerificado(decoded: {
  email_verified?: unknown;
  portal?: unknown;
  firebase?: { sign_in_provider?: unknown };
}): string | null {
  if (decoded.portal !== true && esSesionAnonima(decoded)) return MENSAJE_SESION_ANONIMA;
  if (!debeExigirEmailVerificado(decoded)) return null;
  if (emailVerificado(decoded)) return null;
  return "Debes verificar tu correo antes de usar esta sección. Revisa tu bandeja de entrada.";
}
