/**
 * Reintento de registro tras un fallo a medio camino.
 *
 * El registro crea primero la cuenta de acceso (Firebase Auth) y después la
 * organización en el servidor. Si lo segundo falla —típicamente un RUT que ya
 * existe (409)— la cuenta de acceso queda creada y con la sesión abierta. Si la
 * persona corrige el RUT y vuelve a pulsar "Crear cuenta", volver a crear la
 * cuenta falla con "el correo ya está en uso" y queda atrapada.
 *
 * Esta función decide si el nuevo intento debe REANUDAR (saltarse la creación
 * de la cuenta de acceso) o crearla de cero. Solo reanuda cuando es
 * exactamente la misma cuenta que este formulario acababa de crear: mismo
 * correo y misma contraseña, y la sesión abierta pertenece a ese correo.
 */

export interface RegistroPendiente {
  correo: string;
  clave: string;
}

export function normalizarCorreoRegistro(correo: string): string {
  return correo.trim().toLowerCase();
}

export function debeReanudarRegistro(
  pendiente: RegistroPendiente | null,
  correo: string,
  clave: string,
  correoSesionActual: string | null | undefined,
): boolean {
  if (!pendiente) return false;
  const correoNorm = normalizarCorreoRegistro(correo);
  if (pendiente.correo !== correoNorm) return false;
  if (pendiente.clave !== clave) return false;
  return normalizarCorreoRegistro(correoSesionActual ?? "") === correoNorm;
}

/**
 * Asegura que exista la cuenta de acceso del registro: la crea, o la reanuda si
 * este mismo formulario ya la había creado (ver `debeReanudarRegistro`).
 * `ref` guarda la cuenta creada para que un reintento no la cree dos veces.
 */
export async function asegurarCuentaDeAcceso(
  ref: { current: RegistroPendiente | null },
  correo: string,
  clave: string,
  correoSesionActual: string | null | undefined,
  crearCuenta: () => Promise<unknown>,
): Promise<void> {
  if (debeReanudarRegistro(ref.current, correo, clave, correoSesionActual)) return;
  await crearCuenta();
  ref.current = { correo: normalizarCorreoRegistro(correo), clave };
}
