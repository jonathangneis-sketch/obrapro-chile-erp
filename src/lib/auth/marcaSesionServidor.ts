/**
 * Marca local de «este navegador tiene cookie de sesión en el servidor».
 *
 * Por qué existe: `onAuthStateChanged` avisa `null` en CADA carga de página de
 * un visitante sin sesión (landing, legales, login del portal). Antes eso
 * mandaba siempre `DELETE /api/auth/session`, y el proxy cuenta `/api/auth/*`
 * y `/login` en el mismo límite de 10 solicitudes por minuto e IP. Un visitante
 * que recorría unas pocas páginas —o una oficina entera detrás de la misma IP—
 * gastaba el cupo y, al iniciar sesión de verdad, el `POST` recibía 429: la
 * cookie no se creaba y el login parecía roto. Con la marca, el `DELETE` solo
 * sale cuando hay algo que borrar (o en el cierre de sesión explícito).
 */
export const MARCA_SESION_SERVIDOR = "obrapro:sesion-servidor";

export function leerMarcaSesion(): boolean {
  try {
    return window.localStorage.getItem(MARCA_SESION_SERVIDOR) === "1";
  } catch {
    return true; // Sin acceso al almacenamiento: mejor borrar de más que dejar una cookie viva.
  }
}

export function escribirMarcaSesion(activa: boolean): void {
  try {
    if (activa) window.localStorage.setItem(MARCA_SESION_SERVIDOR, "1");
    else window.localStorage.removeItem(MARCA_SESION_SERVIDOR);
  } catch {
    // Modo privado o almacenamiento bloqueado: no es crítico.
  }
}

/** ¿Hay que pedirle al servidor que borre la cookie de sesión? */
export function debeBorrarSesionServidor({ forzar }: { forzar: boolean }): boolean {
  return forzar || leerMarcaSesion();
}

/**
 * Evita re-enviar el MISMO token a `/api/auth/session` en cada carga de página.
 *
 * `onAuthStateChanged` dispara en cada navegación completa, y antes cada una
 * hacía `POST /api/auth/session`. El proxy cuenta `/api/auth/*` en un cupo de
 * 10 por minuto e IP, así que alguien que abría ~10 pantallas en un minuto (o
 * una oficina con varias personas detrás de la misma IP) recibía 429 y la
 * cookie dejaba de renovarse; además cada carga dejaba una fila en el registro
 * de accesos del panel. Con esta marca solo se envía cuando el token cambió
 * (Firebase lo renueva cada hora) o pasó un rato prudente.
 *
 * Nunca se salta en `/login`: si el proxy mandó ahí, es porque la cookie faltó,
 * y hay que reponerla aunque el token sea el mismo.
 */
export const MARCA_SYNC_SESION = "obrapro:sesion-sync";
/** Por debajo de la vida de la cookie (60 min) para que nunca expire antes de renovarla. */
export const VENTANA_SYNC_MS = 40 * 60_000;

/** Huella corta y no reversible del token (no se guarda el token). */
export async function huellaToken(idToken: string): Promise<string> {
  try {
    const datos = new TextEncoder().encode(idToken);
    const hash = await crypto.subtle.digest("SHA-256", datos);
    return Array.from(new Uint8Array(hash).slice(0, 12))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return "";
  }
}

export function debeSincronizarSesion(
  huella: string,
  ruta: string,
  ahora: number,
  guardado: string | null,
): boolean {
  if (!huella) return true;
  if (ruta.startsWith("/login")) return true;
  if (!guardado) return true;
  const [h, t] = guardado.split("|");
  const cuando = Number(t);
  if (h !== huella || !Number.isFinite(cuando)) return true;
  return ahora - cuando > VENTANA_SYNC_MS;
}

export function leerSyncSesion(): string | null {
  try {
    return window.sessionStorage.getItem(MARCA_SYNC_SESION);
  } catch {
    return null;
  }
}

export function escribirSyncSesion(huella: string | null, ahora = Date.now()): void {
  try {
    if (huella) window.sessionStorage.setItem(MARCA_SYNC_SESION, `${huella}|${ahora}`);
    else window.sessionStorage.removeItem(MARCA_SYNC_SESION);
  } catch {
    // No crítico.
  }
}

const enviosEnCurso = new Map<string, Promise<boolean>>();

/**
 * Un solo envío a la vez por token. Al iniciar sesión, `onAuthStateChanged` y
 * el login piden la cookie en el mismo instante: salían dos POST iguales, el
 * servidor no alcanzaba a reconocer el equipo entre uno y otro y mandaba dos
 * correos de «nuevo inicio de sesión». El segundo espera el resultado del primero.
 */
export function enviarSesionUnaVez(huella: string, enviar: () => Promise<boolean>): Promise<boolean> {
  if (!huella) return enviar();
  const enCurso = enviosEnCurso.get(huella);
  if (enCurso) return enCurso;
  const envio = enviar().finally(() => enviosEnCurso.delete(huella));
  enviosEnCurso.set(huella, envio);
  return envio;
}

/** Deja la cookie de sesión del servidor con este token y recuerda que quedó al día. */
export function publicarSesion(idToken: string, huella: string): Promise<boolean> {
  return enviarSesionUnaVez(huella, async () => {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) return false;
    escribirMarcaSesion(true);
    escribirSyncSesion(huella);
    return true;
  });
}
