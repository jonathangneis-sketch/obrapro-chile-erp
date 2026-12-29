/**
 * Comprobación de contraseña del portal (server-only). La usan el login y el
 * cambio voluntario de clave.
 */
import { fetchConTimeout } from "@/lib/infrastructure/fetchConTimeout";

interface RespuestaIdentityToolkit {
  idToken?: string;
  localId?: string;
  error?: { message?: string };
}

/**
 * Comprueba usuario y contraseña contra Firebase Auth por REST.
 *
 * Devuelve el `uid` si las credenciales son válidas, o `null` en cualquier otro
 * caso (contraseña mala, cuenta inexistente, cuenta deshabilitada). No
 * distingue el motivo hacia afuera.
 *
 * La API key es la pública del proyecto (NEXT_PUBLIC_*): no es un secreto, ya
 * está en el navegador. El endpoint de Identity Toolkit solo la usa para
 * identificar el proyecto, no autoriza nada por sí mismo.
 */
export async function verificarCredenciales(
  email: string,
  password: string,
): Promise<string | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    // Sin API key no se puede verificar; se trata como fallo de configuración
    // (500 aguas arriba), no como credenciales malas.
    throw new Error("Falta NEXT_PUBLIC_FIREBASE_API_KEY");
  }

  // Con el emulador de Auth (solo desarrollo local) la misma API vive en él.
  const emulador =
    process.env.NODE_ENV !== "production"
      ? process.env.FIREBASE_AUTH_EMULATOR_HOST
      : undefined;
  const base = emulador
    ? `http://${emulador}/identitytoolkit.googleapis.com`
    : "https://identitytoolkit.googleapis.com";
  // EST-09: tope de tiempo; si Firebase no responde, el error sube como fallo de
  // servicio (500 aguas arriba), nunca como "credenciales malas".
  const resp = await fetchConTimeout(
    `${base}/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: false }),
    },
    { timeoutMs: 10_000, nombreServicio: "firebase-auth-portal" },
  );

  const data = (await resp
    .json()
    .catch(() => ({}))) as RespuestaIdentityToolkit;
  if (resp.ok && typeof data.localId === "string" && data.localId) {
    return data.localId;
  }
  // Ningún código de error se propaga al cliente: todos significan lo mismo
  // desde afuera ("no entras"). Se registran solo del lado del servidor.
  if (data.error?.message) {
    console.warn(
      // Sin el correo: la cuenta sintética contiene el RUT (SEC-20).
      `[portal] contraseña rechazada (${data.error.message})`,
    );
  }
  return null;
}
