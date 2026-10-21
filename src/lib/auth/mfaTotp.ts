/**
 * Segundo factor (TOTP) del panel de empresas — Parte C, punto 4.
 * a────────────────────────────────────────────────────────────────────────────
 *
 * ── Estado: detrás de un interruptor, y a propósito ─────────────────────────
 * Todo el flujo de TOTP queda detrás de `NEXT_PUBLIC_MFA_TOTP=1`
 * (`mfaTotpHabilitado()`). Con el interruptor apagado —el estado por defecto—
 * este módulo compila y se puede importar sin que el build dependa de nada, y
 * el login nunca entra en la rama de MFA.
 *
 * Para ENCENDERLO de verdad hay que activar Identity Platform y el proveedor
 * TOTP en la consola de Google Cloud (ver "Acciones del usuario" del informe).
 * Sin esa activación Firebase responde `auth/operation-not-allowed`, y ese es
 * justamente el motivo de que el código no asuma que está disponible.
 *
 * ── Qué hace ────────────────────────────────────────────────────────────────
 *   · `errorRequiereMfa(err)` y `errorCodigoInvalido(err)`: clasifican el error
 *     de Firebase sin mirar el SDK, para poder probarlas como funciones puras.
 *   · `leerFactoresTotp(user)`: lee los segundos factores TOTP ya enrolados.
 *   · `crearSecretoTotp(session)`: genera el secreto y la URI `otpauth://` que
 *     se convierte en el QR que escanea la app de autenticación.
 *
 * La firma del código y el secreto NO se registran nunca en logs.
 */
import {
  multiFactor,
  TotpMultiFactorGenerator,
  TotpSecret,
  type MultiFactorResolver,
  type User,
} from "firebase/auth";

import { mfaTotpHabilitado } from "@/lib/auth/mfaPolicy";

/** ¿El error de Firebase pide un segundo factor para completar el login? */
export function errorRequiereMfa(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? "";
  return code === "auth/multi-factor-auth-required";
}

/** ¿El error es un código TOTP incorrecto o vencido? */
export function errorCodigoInvalido(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? "";
  return (
    code === "auth/invalid-verification-code" ||
    code === "auth/code-expired" ||
    code === "auth/invalid-multi-factor-session"
  );
}

/** El resolver de MFA que Firebase adjunta al error de login. */
export function resolverDeError(err: unknown): MultiFactorResolver | null {
  if (!errorRequiereMfa(err)) return null;
  const r = (err as { resolver?: MultiFactorResolver })?.resolver;
  return r ?? null;
}

/** Segundos factores TOTP ya enrolados por el usuario. */
export function leerFactoresTotp(user: User) {
  return multiFactor(user).enrolledFactors.filter(
    (f) => f.factorId === TotpMultiFactorGenerator.FACTOR_ID,
  );
}

/** ¿La cuenta ya tiene un TOTP enrolado? */
export function tieneTotpEnrolado(user: User | null | undefined): boolean {
  if (!user) return false;
  try {
    return leerFactoresTotp(user).length > 0;
  } catch {
    // `multiFactor()` lanza si el SDK no está inicializado; en ese caso no
    // podemos afirmar que tenga segundo factor.
    return false;
  }
}

export interface SecretoTotp {
  /** Secreto en base32 (para escribir a mano si no se puede escanear el QR). */
  secret: string;
  /** URI `otpauth://totp/...` que se dibuja como QR. */
  otpauthUri: string;
}

/**
 * Genera un secreto TOTP nuevo para una sesión de enrolamiento.
 *
 * `session` viene de `multiFactor(user).getSession()` en el cliente. Se recibe
 * como parámetro (no se llama al SDK aquí) para poder probar sin Firebase.
 */
export async function crearSecretoTotp(session: {
  generateTotpSecret: () => Promise<TotpSecret>;
  displayName: string;
}): Promise<SecretoTotp> {
  const secreto = await session.generateTotpSecret();
  return {
    secret: secreto.secretKey,
    otpauthUri: secreto.generateQrCodeUrl(
      "ObraPro Chile",
      session.displayName || "ObraPro",
    ),
  };
}

/**
 * Completa el login resolviendo el desafío de segundo factor con un código TOTP.
 *
 * `resolver` es el `MultiFactorResolver` que Firebase adjuntó al error de login;
 * `verificacion` es el `TotpMultiFactorGenerator.assertionForSignIn(...)`. Se
 * reciben como parámetros para no acoplar la función al SDK y poder probar el
 * flujo con dobles.
 */
export async function resolverLoginConTotp(entrada: {
  resolver: { resolveSignIn: (assertion: unknown) => Promise<unknown> };
  assertion: unknown;
}): Promise<unknown> {
  return entrada.resolver.resolveSignIn(entrada.assertion);
}

export { mfaTotpHabilitado };
