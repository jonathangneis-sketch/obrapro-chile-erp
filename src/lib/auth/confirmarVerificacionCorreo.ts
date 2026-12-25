/**
 * Confirma en el cliente que el correo ya quedó verificado y deja la sesión
 * lista para el servidor.
 *
 * ¿Por qué no basta con `reload()`? `reload()` actualiza el usuario en memoria
 * (`emailVerified = true`) pero el ID token que ya se emitió sigue diciendo
 * `email_verified: false` hasta que vence (hasta una hora). Las rutas del
 * servidor que exigen correo verificado leen ESE token, así que una empresa
 * recién registrada veía "Debes verificar tu correo" en invitaciones, accesos
 * a proyectos y otras rutas aunque ya hubiera confirmado. Aquí se fuerza un
 * token nuevo y se renueva la cookie de sesión.
 *
 * Nunca lanza: si el refresco falla, el usuario igual está verificado (lo dice
 * Firebase) y la próxima renovación normal del token lo arreglará.
 */
export interface UsuarioVerificable {
  emailVerified: boolean;
  reload: () => Promise<void>;
  getIdToken: (forzarRefresco?: boolean) => Promise<string>;
}

export async function confirmarVerificacionCorreo(
  usuario: UsuarioVerificable,
  sincronizarSesion: () => Promise<boolean>,
): Promise<boolean> {
  await usuario.reload();
  if (!usuario.emailVerified) return false;
  try {
    await usuario.getIdToken(true);
    await sincronizarSesion();
  } catch (err) {
    console.warn("[confirmarVerificacionCorreo] No se pudo renovar el token:", err);
  }
  return true;
}
