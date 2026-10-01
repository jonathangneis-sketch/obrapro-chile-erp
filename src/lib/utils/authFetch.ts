"use client";

/**
 * `fetch` con el ID Token de Firebase en `Authorization: Bearer`.
 *
 * Las rutas `/api/rrhh/**` y `/api/integraciones/**` usan `verificarSesionStaff`
 * (solo header Bearer; la organización sale del token, nunca del body). Un
 * `fetch` simple devolvía 401 y la pantalla mostraba "no se pudo generar".
 */
import { auth } from "@/lib/firebase";

export async function obtenerIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
  return user.getIdToken();
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await obtenerIdToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}

/** Extrae el mensaje de error de una respuesta JSON `{ error }` o cae a un texto genérico. */
export async function mensajeDeError(res: Response, porDefecto: string): Promise<string> {
  try {
    const j = (await res.json()) as { error?: string };
    return j?.error || porDefecto;
  } catch {
    return porDefecto;
  }
}
