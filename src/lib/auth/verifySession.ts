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
  if (!token) return false;
  try {
    await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    return true;
  } catch {
    return false;
  }
}
