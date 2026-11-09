"use client";

/**
 * useMemoExport — hook seguro para exportar memorias de cálculo en PDF.
 *
 * La generación ocurre en el servidor (/api/memorias/[especialidad]).
 * El servidor verifica el JWT + plan PRO antes de retornar el blob.
 * Este hook sólo maneja: obtener el token, llamar la API, trigger la descarga.
 *
 * Garantías de seguridad:
 *   - El idToken se refresca en cada llamada (force=true) para evitar tokens expirados
 *   - El servidor hace la verificación real; este hook no tiene acceso al plan
 *   - Un 403 con upgrade:true redirige al usuario a /dashboard/billing
 *
 * @example
 *   const { exportPdf, exporting, exportError } = useMemoExport("sanitario");
 *   <button onClick={() => exportPdf(payload, "memoria_sanitaria.pdf")} disabled={exporting}>
 *     {exporting ? "Generando..." : "Descargar PDF"}
 *   </button>
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useCallback } from "react";
import { auth } from "@/lib/firebase";

export type MemoEspecialidad = "sanitario" | "gas" | "termico";

interface UseMemoExportReturn {
  /** `true` si el PDF se descargó; `false` si el caller debe usar su fallback. */
  exportPdf: (payload: unknown, filename?: string) => Promise<boolean>;
  exporting: boolean;
  exportError: string | null;
  clearError: () => void;
}

export function useMemoExport(
  especialidad: MemoEspecialidad,
): UseMemoExportReturn {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const exportPdf = useCallback(
    async (payload: unknown, filename?: string): Promise<boolean> => {
      setExporting(true);
      setExportError(null);

      try {
        // 1. Obtener token refrescado (detecta cambios de plan recientes)
        const user = auth.currentUser;
        if (!user) {
          setExportError("Debes iniciar sesión para exportar.");
          return false;
        }
        const idToken = await user.getIdToken(/* forceRefresh */ true);

        // 2. Llamar API route server-side
        const res = await fetch(`/api/memorias/${especialidad}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ payload }),
        });

        // 3. Manejar errores con upgrade prompt
        if (!res.ok) {
          const ct = res.headers.get("Content-Type") ?? "";
          if (ct.includes("application/json")) {
            const err = (await res.json()) as {
              error?: string;
              upgrade?: boolean;
            };
            if (res.status === 403 && err.upgrade) {
              // Plan insuficiente — redirigir a billing
              window.location.href = "/dashboard/billing";
              return false;
            }
            setExportError(err.error ?? `Error ${res.status}`);
          } else {
            setExportError(`Error ${res.status} al generar el PDF`);
          }
          return false;
        }

        // 4. Trigger descarga del blob PDF
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const defaultName = `memoria_${especialidad}_${Date.now()}.pdf`;
        a.href = url;
        a.download = filename ?? defaultName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return true;
      } catch (e) {
        const msg = mensajeErrorUsuario(e, "Error de conexión");
        setExportError(msg);
        return false;
      } finally {
        setExporting(false);
      }
    },
    [especialidad],
  );

  const clearError = useCallback(() => setExportError(null), []);

  return { exportPdf, exporting, exportError, clearError };
}
