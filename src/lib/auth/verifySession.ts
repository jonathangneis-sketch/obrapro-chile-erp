import { jwtVerify, createRemoteJWKSet } from "jose";

const FIREBASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "obrapro-chile";
const JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const JWKS = createRemoteJWKSet(new URL(JWKS_URL));

/**
 * Verifica un Firebase ID Token usando la clave pública de Google.
 * Válido tanto para usuarios Google OAuth como Firebase Anonymous.
 * Retorna false para tokens vacíos, malformados o expirados.
 */
export async function verifyFirebaseToken(token: string): Promise<boolean> {
  return (await verificarTokenEdge(token)) !== null;
}

/**
 * Verifica el token en el Edge y DEVUELVE SUS CLAIMS.
 *
 * `verifyFirebaseToken` solo decía sí/no, y por eso el guard de `/dashboard`
 * en `proxy.ts` dejaba pasar cualquier token del proyecto Firebase — incluido
 * el de un trabajador del portal. Un token válido no es lo mismo que un token
 * DE ESTA APLICACIÓN: el sistema tiene dos identidades a propósito
 * (ver `lib/auth/apiSession.ts`), y el guard tiene que poder distinguirlas.
 *
 * Devuelve `null` si el token no es válido.
 */
export async function verificarTokenEdge(
  token: string,
): Promise<ClaimsToken | null> {
  if (!token) return null;
  // Emulador de Auth (solo desarrollo local): sus tokens no van firmados, así
  // que se decodifican sin verificar firma. Doble candado: la variable del
  // emulador Y un entorno que no sea producción.
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.FIREBASE_AUTH_EMULATOR_HOST
  ) {
    try {
      const [, cuerpo] = token.split(".");
      const json = JSON.parse(
        atob(cuerpo.replace(/-/g, "+").replace(/_/g, "/")),
      ) as ClaimsToken;
      return json.sub ? json : null;
    } catch {
      return null;
    }
  }
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    return payload as ClaimsToken;
  } catch {
    return null;
  }
}

/** Claims que distinguen una sesión de staff de una de portal. */
export interface ClaimsToken {
  sub?: string;
  /** Presente y `true` solo en tokens del Portal del Trabajador. */
  portal?: boolean;
  portalOrgId?: string;
  trabajadorId?: string;
  /** Presente solo en tokens de staff del ERP. */
  organizationId?: string;
  rolAplicacion?: string;
  [clave: string]: unknown;
}

/**
 * ¿Este token pertenece al Portal del Trabajador?
 *
 * Es la comprobación que separa las dos aplicaciones. Se escribe una sola vez
 * y se usa en los tres lugares que deben rechazar la identidad equivocada
 * —proxy, cookie de sesión y asignación de claims— para que no vuelvan a
 * divergir.
 */
export function esTokenDePortal(claims: ClaimsToken | null | undefined): boolean {
  return claims?.portal === true;
}
