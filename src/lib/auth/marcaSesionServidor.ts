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
