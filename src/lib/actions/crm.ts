"use server";

/**
 * ⛔ SERVER ACTIONS RETIRADAS (sep-2026) — no reconectar.
 *
 * Estas acciones llamaban a `CRMRepository` (SDK cliente de Firestore) desde el
 * servidor, donde `auth.currentUser` no existe: todas fallaban con "No
 * authenticated user". Las pantallas del CRM usan `CRMRepository` directamente
 * desde el cliente (con la sesión del navegador), como el resto de los módulos.
 */
export {};
