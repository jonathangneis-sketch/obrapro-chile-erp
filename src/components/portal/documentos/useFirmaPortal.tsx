"use client";

/**
 * Firma con PIN de un documento del portal.
 *
 * Una sola forma de firmar para Documentos y Remuneraciones: se elige el
 * documento, se abre el teclado del PIN y se llama a la ruta `.../firmar` del
 * documento. La fecha, la IP y quién firmó las pone el servidor. Es firma
 * electrónica simple (Ley 19.799).
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FirmaSeguraModal } from "@/components/portal/FirmaSeguraModal";

type AuthFetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface FirmaPendiente {
  titulo: string;
  /** Ruta `POST` que recibe `{ pin }`. */
  ruta: string;
}

/** Mensaje para el trabajador según lo que respondió la ruta de firma. */
export function mensajeFirma(
  cuerpo: {
    error?: unknown;
    pinNoConfigurado?: unknown;
    pinBloqueado?: unknown;
  } | null,
): string {
  if (cuerpo?.pinBloqueado) {
    return "Tu PIN de firma está bloqueado por seguridad. Contacta a RR.HH. o a tu jefatura de obra para restablecerlo.";
  }
  if (cuerpo?.pinNoConfigurado)
    return "Todavía no creaste tu PIN de firma. Créalo en Más › Mi perfil.";
  return typeof cuerpo?.error === "string" && cuerpo.error
    ? cuerpo.error
    : "No se pudo registrar tu firma.";
}

export function useFirmaPortal(
  authFetch: AuthFetch,
  alFirmar: () => Promise<void> | void,
) {
  const [pendiente, setPendiente] = useState<FirmaPendiente | null>(null);
  const refs = useRef({ authFetch, alFirmar });
  useEffect(() => {
    refs.current = { authFetch, alFirmar };
  });

  const cerrar = useCallback(() => setPendiente(null), []);

  const firmar = useCallback(
    async (pin: string) => {
      if (!pendiente) return;
      let res: Response;
      try {
        res = await refs.current.authFetch(pendiente.ruta, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin }),
        });
      } catch {
        toast.error("Revisa tu conexión e inténtalo de nuevo.");
        throw new Error("sin_conexion");
      }
      const cuerpo = await res.json().catch(() => null);

      if (!res.ok) {
        if (cuerpo?.yaFirmada) {
          // Se firmó desde otro lado: se actualiza la lista y no se trata como error.
          toast.info("Este documento ya estaba firmado.");
          setPendiente(null);
          await refs.current.alFirmar();
          return;
        }
        const mensaje = mensajeFirma(cuerpo);
        toast.error(mensaje);
        // Con un PIN de 4 números no sirve reintentar: se cierra el teclado.
        if (cuerpo?.pinDebeCambiar) {
          setPendiente(null);
          return;
        }
        throw new Error(mensaje);
      }

      // Se vuelve a leer del servidor: la fecha de la firma la pone él.
      await refs.current.alFirmar();
      toast.success(`Firmaste: ${pendiente.titulo}`);
      setPendiente(null);
    },
    [pendiente],
  );

  const modal = (
    <FirmaSeguraModal
      isOpen={pendiente !== null}
      onClose={cerrar}
      onSuccess={firmar}
      title="Firma con tu PIN"
      subtitle={pendiente ? `Vas a firmar: ${pendiente.titulo}.` : undefined}
      actionText="Validando tu firma…"
    />
  );

  return { pedirFirma: setPendiente, modal };
}
