import {
  GoogleAuthProvider,
  linkWithCredential,
  type OAuthCredential,
  type User,
} from "firebase/auth";

export interface CredencialGooglePendiente {
  credencial: OAuthCredential;
  email: string;
}

/**
 * Extrae la credencial de Google del error
 * `auth/account-exists-with-different-credential`.
 *
 * Ese error significa que el correo de Google ya tiene una cuenta con
 * contraseña en el proyecto. Firebase no crea una segunda cuenta para el mismo
 * email, así que la única salida es vincular el proveedor cuando el usuario
 * demuestre que es dueño de la cuenta (ingresando su contraseña).
 *
 * Devuelve `null` para cualquier otro error o si el SDK no entrega la
 * credencial, en cuyo caso no hay nada que vincular.
 */
export function credencialGoogleDeError(
  err: unknown,
): CredencialGooglePendiente | null {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? (err as { code?: string }).code
      : undefined;
  if (code !== "auth/account-exists-with-different-credential") return null;

  const credencial = GoogleAuthProvider.credentialFromError(
    err as Parameters<typeof GoogleAuthProvider.credentialFromError>[0],
  );
  const email = (err as { customData?: { email?: string } }).customData?.email;
  if (!credencial || !email) return null;

  return { credencial, email };
}

/**
 * Vincula la credencial pendiente a la sesión recién autenticada.
 *
 * Solo actúa si el correo de la credencial coincide con el correo con el que
 * se acaba de iniciar sesión: vincular la cuenta de Google de una persona a la
 * cuenta de otra sería un error silencioso y difícil de deshacer.
 *
 * Nunca lanza: si la vinculación falla, el ingreso con contraseña ya ocurrió y
 * debe completarse igual. `pendiente` indica que había una credencial
 * aplicable, para que la interfaz pueda avisar si no se pudo vincular.
 */
export async function vincularCredencialGoogle(
  user: User,
  credencial: CredencialGooglePendiente | null,
  email: string,
): Promise<{ vinculado: boolean; pendiente: boolean }> {
  const aplica =
    credencial !== null &&
    credencial.email.trim().toLowerCase() === email.trim().toLowerCase();
  if (!aplica) return { vinculado: false, pendiente: false };

  try {
    await linkWithCredential(user, credencial.credencial);
    return { vinculado: true, pendiente: true };
  } catch (err) {
    const code = (err as { code?: string })?.code ?? "";
    if (code === "auth/provider-already-linked") {
      return { vinculado: true, pendiente: true };
    }
    if (code !== "auth/credential-already-in-use") {
      console.warn(
        "[auth] No se pudo vincular la cuenta de Google:",
        code || err,
      );
    }
    return { vinculado: false, pendiente: true };
  }
}
