"use server";

/**
 * ⛔ SERVER ACTIONS RETIRADAS (sep-2026) — no reconectar.
 *
 * Llamaban a `ProyectoRepository` (SDK cliente de Firestore) desde el servidor,
 * donde no hay sesión (`auth.currentUser` no existe): crear un proyecto fallaba
 * siempre con "No authenticated user". La pantalla "Nuevo proyecto" llama ahora
 * al repositorio directamente desde el navegador.
 */
export {};
