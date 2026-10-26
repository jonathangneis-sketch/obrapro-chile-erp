import { mensajeErrorAuth } from "@/lib/auth/mensajeErrorAuth";

export interface ErrorGoogleInterpretado {
  code?: string;
  email?: string;
  mensaje: string;
}

/**
 * Traduce un error del SDK de Firebase al texto que ve el usuario y, cuando
 * corresponde, al correo que debe quedar precargado en el formulario.
 *
 * En `auth/account-exists-with-different-credential` el correo ya tiene una
 * cuenta con contraseña: se devuelve el email para que el usuario solo tenga
 * que escribir la contraseña y el flujo de vinculación continúe solo.
 */
export function interpretarErrorGoogle(
  err: unknown,
): ErrorGoogleInterpretado {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? (err as { code?: string }).code
      : undefined;

  const email =
    code === "auth/account-exists-with-different-credential"
      ? (err as { customData?: { email?: string } }).customData?.email
      : undefined;

  return { code, email, mensaje: mensajeErrorAuth(code) };
}
