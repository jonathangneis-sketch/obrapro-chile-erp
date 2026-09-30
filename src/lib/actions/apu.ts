"use server";

/**
 * ⛔ SERVER ACTIONS RETIRADAS (sep-2026) — no reconectar.
 *
 * Llamaban a `APURepository` (SDK cliente de Firestore) desde el servidor, donde
 * no hay sesión (`auth.currentUser` no existe), así que fallaban siempre. El
 * Maestro de APUs y sus formularios usan ahora
 * `@/lib/services/apuClientService` desde el navegador. También se eliminó el
 * "inyector de datos base" (precios y proveedores inventados en el catálogo).
 */
export {};
