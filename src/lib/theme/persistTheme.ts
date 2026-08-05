/**
 * src/lib/theme/persistTheme.ts
 *
 * Capa de persistencia del tema.
 * Sincroniza la preferencia con Firestore (usuario autenticado) y localStorage (fallback).
 *
 * - No importa React: puede llamarse desde cualquier contexto cliente.
 * - Usar doc() con setDoc(merge:true) para no sobrescribir otros campos del usuario.
 */
import { doc, setDoc, getDoc } from "firebase/firestore";
import { db, isFirebaseReady } from "@/lib/firebase";
import {
  ThemeId,
  THEME_STORAGE_KEY,
  THEME_FIRESTORE_FIELD,
  isValidThemeId,
  writeThemeToStorage,
} from "./_definitions";

/**
 * Persiste la preferencia de tema del usuario.
 *
 * - Si el usuario esta autenticado y Firebase esta listo: escribe en Firestore
 *   en usuarios/{uid}.preferences.theme + localStorage (para carga instantanea).
 * - Si no: solo localStorage.
 *
 * usuarios/ es el hogar canónico (auditoría ago-2026 — ver AuthRepository.ts);
 * users/ queda como fallback de lectura para preferencias guardadas antes de
 * la unificación.
 */
export async function persistThemePreference(
  uid: string | null,
  themeId: ThemeId,
): Promise<void> {
  // Siempre escribir localStorage para carga instantanea sin latencia
  writeThemeToStorage(themeId);

  if (!uid || !isFirebaseReady) return;

  try {
    await setDoc(
      doc(db, "usuarios", uid),
      { preferences: { theme: themeId } },
      { merge: true },
    );
  } catch (err) {
    // No es critico: la preferencia ya esta en localStorage
    console.warn(
      "[ObraPro Theme] No se pudo sincronizar tema con Firestore:",
      err,
    );
  }
}

/**
 * Carga la preferencia de tema desde Firestore.
 * Se llama despues de autenticar para sincronizar con la cuenta del usuario.
 * Retorna null si no existe preferencia guardada en Firestore.
 */
export async function loadThemeFromFirestore(
  uid: string,
): Promise<ThemeId | null> {
  if (!isFirebaseReady) return null;

  try {
    let snap = await getDoc(doc(db, "usuarios", uid));
    if (!snap.exists()) snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists()) return null;
    const raw = snap.data()?.preferences?.theme;
    return isValidThemeId(raw) ? raw : null;
  } catch (err) {
    console.warn(
      "[ObraPro Theme] No se pudo cargar tema desde Firestore:",
      err,
    );
    return null;
  }
}
