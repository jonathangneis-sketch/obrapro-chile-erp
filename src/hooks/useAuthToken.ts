"use client";

import { useCallback } from "react";
import { auth } from "@/lib/firebase";

/**
 * Devuelve una función estable para obtener el ID Token de Firebase del
 * usuario actual, listo para el header `Authorization: Bearer <token>` en
 * llamadas a rutas /api/*.
 *
 * Extraído de la duplicación idéntica que existía en apus/page.tsx,
 * apus/[id]/page.tsx, APUCanvas.tsx, ResourcePickerModal.tsx,
 * ResourceTable.tsx y ResourceModal.tsx.
 *
 * Uso:
 *   const getAuthToken = useAuthToken();
 *   const token = await getAuthToken();
 */
export function useAuthToken() {
  return useCallback(async (): Promise<string> => {
    const user = auth.currentUser;
    if (!user) return "";
    return user.getIdToken();
  }, []);
}
