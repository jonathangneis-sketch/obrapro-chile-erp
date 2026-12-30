"use client";

import { useCallback, useEffect, useState } from "react";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { esIdObraEjemplo } from "@/lib/domain/proyectos/obraEjemploId";

/** Caché del proyecto activo (ver ProjectContext). */
const CLAVE_PROYECTO_ACTIVO = "obraproActiveProject";

/**
 * Estado de la obra de ejemplo de la organización y acciones para cargarla o
 * borrarla. Todo pasa por `/api/projects/ejemplo` (servidor): el navegador no
 * puede crear proyectos y no se lee el documento directo porque las reglas
 * rechazan leer un proyecto que todavía no existe.
 *
 * `existe` es null mientras no se sabe (o si la lectura falló): en ese caso la
 * tarjeta no se dibuja, en vez de ofrecer algo que tal vez ya existe.
 */
export function useObraEjemplo(habilitado: boolean) {
  const [existe, setExiste] = useState<boolean | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  useEffect(() => {
    if (!habilitado) return;
    let vigente = true;
    authFetch("/api/projects/ejemplo")
      .then(async (res) => {
        if (!res.ok) return;
        const j = (await res.json()) as { existe?: boolean; id?: string };
        if (!vigente) return;
        setExiste(j.existe === true);
        setId(typeof j.id === "string" ? j.id : null);
      })
      .catch((e) => console.error("[useObraEjemplo]", e));
    return () => {
      vigente = false;
    };
  }, [habilitado]);

  /** Crea la obra de ejemplo. Devuelve su id, o lanza un Error con mensaje para pantalla. */
  const crear = useCallback(async (): Promise<string> => {
    setTrabajando(true);
    try {
      const res = await authFetch("/api/projects/ejemplo", { method: "POST" });
      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudo cargar la obra de ejemplo. Intenta de nuevo."));
      const j = (await res.json()) as { id: string };
      setExiste(true);
      setId(j.id);
      return j.id;
    } finally {
      setTrabajando(false);
    }
  }, []);

  /** Borra la obra de ejemplo con todos sus datos. Lanza un Error con mensaje para pantalla. */
  const borrar = useCallback(async (): Promise<void> => {
    setTrabajando(true);
    try {
      const res = await authFetch("/api/projects/ejemplo", { method: "DELETE" });
      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudo borrar la obra de ejemplo. Intenta de nuevo."));
      setExiste(false);
      // Que el menú no siga ofreciendo como «obra activa» una que ya no existe.
      try {
        const raw = window.localStorage.getItem(CLAVE_PROYECTO_ACTIVO);
        if (raw && esIdObraEjemplo((JSON.parse(raw) as { id?: unknown }).id)) {
          window.localStorage.removeItem(CLAVE_PROYECTO_ACTIVO);
        }
      } catch {
        /* sin almacenamiento o caché ilegible: nada que limpiar */
      }
    } finally {
      setTrabajando(false);
    }
  }, []);

  return { existe, id, trabajando, crear, borrar };
}
