/**
 * ObraPro Chile — Helpers de localStorage seguros
 * Todos los accesos usan try/catch para evitar crashes por JSON corrupto,
 * cuota excedida, o restricciones de extensiones del navegador.
 */

import type { ProyectoActivo } from "@/hooks/useProyectoActivo";

/**
 * @deprecated Alias de compatibilidad. El contrato tipado único del proyecto
 * activo es ProyectoActivo (incluye mandante, cliente y metadatos).
 */
export type ActiveProject = ProyectoActivo;

const LS_KEY_ACTIVE = "obraproActiveProject";

/**
 * Lee el proyecto activo desde localStorage.
 * @returns El proyecto activo o null si no existe o está corrupto.
 */
export function getActiveProject(): ActiveProject | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LS_KEY_ACTIVE);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveProject;
  } catch {
    return null;
  }
}

/**
 * Guarda el proyecto activo en localStorage.
 */
export function setActiveProject(project: ActiveProject): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_KEY_ACTIVE, JSON.stringify(project));
  } catch {
    console.warn(
      "[storage] No se pudo guardar el proyecto activo en localStorage.",
    );
  }
}

/**
 * Elimina el proyecto activo del localStorage.
 */
export function clearActiveProject(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LS_KEY_ACTIVE);
  } catch {
    // silencioso
  }
}

/**
 * Helper genérico de lectura segura.
 * @returns El valor parseado o el defaultValue si falla.
 */
export function safeGetItem<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

/**
 * Helper genérico de escritura segura.
 */
export function safeSetItem(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    console.warn(`[storage] No se pudo guardar '${key}' en localStorage.`);
  }
}
