import type { User } from "firebase/auth";
import { esRolValido } from "@/lib/domain/rbac/permissions";

/**
 * Garantiza que el ID token del usuario lleve el custom claim `organizationId`
 * que exigen las Firestore Rules v2. Si el claim ya coincide, no hace nada
 * (evita llamadas innecesarias). Si falta o cambió, lo pide a /api/auth/claims
 * (que verifica membresía server-side) y refresca el token localmente.
 *
 * También se pide si falta el rol. Las cuentas anteriores a `rolAplicacion` tenían
 * la empresa correcta en el token y nunca se renovaban: al dueño se le negaban
 * nómina, finanzas y CRM en su propia empresa (diagnóstico 28-dic-2026: 5 de 6
 * dueños).
 *
 * Devuelve `true` si el token cambió: la cookie del servidor quedó con el viejo.
 *
 * Sin este paso, tras desplegar las Rules v2 los usuarios existentes quedarían
 * sin claim → isAuth() = false → "Missing or insufficient permissions".
 */
export async function ensureOrgClaim(
  user: Pick<User, "getIdToken" | "getIdTokenResult">,
  organizationId: string,
): Promise<boolean> {
  try {
    const tokenResult = await user.getIdTokenResult();
    const { claims } = tokenResult;
    if (claims.organizationId === organizationId && claims.role && esRolValido(claims.rolAplicacion)) return false;

    const idToken = await user.getIdToken();
    if (!idToken) return false; // Stub demo sin token real
    const res = await fetch("/api/auth/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, organizationId }),
    });
    if (!res.ok) return false;
    await user.getIdToken(true); // refresca el token con el claim recién seteado
    return true;
  } catch {
    // Non-fatal: el claim se reintentará en el próximo login.
    return false;
  }
}
