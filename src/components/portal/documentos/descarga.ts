"use client";

/**
 * Abrir y descargar archivos del portal con sesión.
 *
 * Los archivos viven detrás de rutas `/api/portal/...` que piden el token, así
 * que un simple enlace `<a href>` no sirve: se piden con `authFetch`.
 *
 * `ver()` es lo normal: muestra el documento dentro de ObraPro (vista previa,
 * con «Descargar» y, si corresponde, «Firmar» en el mismo visor). `descargar()`
 * queda para lo que no tiene sentido mirar antes, como la exportación de datos.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { abrirDocumento, descargarArchivo, type AccionVisor } from "@/lib/documentos/visorDocumento";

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

  const pedirArchivo = useCallback(async (ruta: string): Promise<{ blob: Blob; tipo: string }> => {
    const res = await ref.current(ruta);
    if (!res.ok) {
      const cuerpo = await res.json().catch(() => null);
      throw new Error(typeof cuerpo?.error === "string" ? cuerpo.error : "No se pudo abrir el documento.");
    }
    const blob = await res.blob();
    return { blob, tipo: res.headers.get("Content-Type") ?? blob.type };
  }, []);

  const descargar = useCallback(
    async (clave: string, ruta: string, nombreBase: string) => {
      setDescargando(clave);
      try {
        const { blob, tipo } = await pedirArchivo(ruta);
        descargarArchivo(blob, `${nombreBase}.${extensionPorTipo(tipo)}`);
      } catch (e) {
        toast.error(mensajeDescarga(e));
      } finally {
        setDescargando(null);
      }
    },
    [pedirArchivo],
  );

  /** Abre el documento en la vista previa; desde ahí se puede descargar. */
  const ver = useCallback(
    async (clave: string, ruta: string, nombreBase: string, titulo: string, accion?: AccionVisor) => {
      setDescargando(clave);
      try {
        const { blob, tipo } = await pedirArchivo(ruta);
        // Si el servidor no dijo el tipo, se asume PDF (lo que entregan estas rutas).
        const archivo = blob.type ? blob : new Blob([blob], { type: tipo || "application/pdf" });
        abrirDocumento({ blob: archivo, nombreArchivo: `${nombreBase}.${extensionPorTipo(tipo)}`, titulo, accion });
      } catch (e) {
        toast.error(mensajeDescarga(e));
      } finally {
        setDescargando(null);
      }
    },
    [pedirArchivo],
  );

  return { descargando, descargar, ver };
}
