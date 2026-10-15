"use client";

/**
 * Descarga de archivos del portal con sesión.
 *
 * Los archivos viven detrás de rutas `/api/portal/...` que piden el token, así
 * que un simple enlace `<a href>` no sirve: se pide con `authFetch` y se entrega
 * al teléfono como archivo.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type AuthFetch = (input: string, init?: RequestInit) => Promise<Response>;

const EXTENSION: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
};

/** Extensión según el tipo que devolvió el servidor (por defecto `pdf`). */
export function extensionPorTipo(contentType: string | null | undefined): string {
  const tipo = (contentType ?? "").split(";")[0].trim().toLowerCase();
  return EXTENSION[tipo] ?? "pdf";
}

/** Texto de error legible para el trabajador, venga de la red o del servidor. */
export function mensajeDescarga(e: unknown): string {
  // `fetch` falla con TypeError cuando no hay señal; su mensaje viene en inglés.
  if (e instanceof TypeError) return "Revisa tu conexión e inténtalo de nuevo.";
  return e instanceof Error && e.message ? e.message : "No se pudo abrir el documento.";
}

export function useDescargaPortal(authFetch: AuthFetch) {
  const [descargando, setDescargando] = useState<string | null>(null);
  // `authFetch` puede cambiar de identidad en cada render; la referencia evita
  // que `descargar` cambie con él.
  const ref = useRef(authFetch);
  useEffect(() => {
    ref.current = authFetch;
  });

  const descargar = useCallback(async (clave: string, ruta: string, nombreBase: string) => {
    setDescargando(clave);
    try {
      const res = await ref.current(ruta);
      if (!res.ok) {
        const cuerpo = await res.json().catch(() => null);
        throw new Error(typeof cuerpo?.error === "string" ? cuerpo.error : "No se pudo abrir el documento.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${nombreBase}.${extensionPorTipo(res.headers.get("Content-Type") ?? blob.type)}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      toast.error(mensajeDescarga(e));
    } finally {
      setDescargando(null);
    }
  }, []);

  return { descargando, descargar };
}
