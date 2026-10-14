"use client";

import { useEffect, useRef, type RefObject } from "react";

const ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Comportamiento accesible de un diálogo modal:
 *  - Escape lo cierra.
 *  - Tab y Shift+Tab se quedan dentro del contenedor.
 *  - El primer elemento enfocable recibe el foco al abrir y el foco vuelve a
 *    quien lo tenía al cerrar.
 *  - El fondo no se desplaza mientras está abierto.
 */
export function useDialogo(
  abierto: boolean,
  contenedor: RefObject<HTMLElement | null>,
  alCerrar: () => void,
): void {
  // `alCerrar` cambia de identidad en cada render del llamador; se lee desde un
  // ref para que el efecto (foco, bloqueo de scroll) solo dependa de `abierto`.
  const cerrarRef = useRef(alCerrar);
  useEffect(() => {
    cerrarRef.current = alCerrar;
  });

  useEffect(() => {
    if (!abierto) return;
    const previoFoco = document.activeElement as HTMLElement | null;
    const previoOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const lista = () =>
      Array.from(contenedor.current?.querySelectorAll<HTMLElement>(ENFOCABLES) ?? []).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );

    // El contenedor puede montarse un tick después (AnimatePresence).
    const t = window.setTimeout(() => lista()[0]?.focus(), 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cerrarRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = lista();
      if (items.length === 0) return;
      const primero = items[0];
      const ultimo = items[items.length - 1];
      const activo = document.activeElement;
      if (!contenedor.current?.contains(activo)) {
        e.preventDefault();
        primero.focus();
      } else if (e.shiftKey && activo === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && activo === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previoOverflow;
      previoFoco?.focus?.();
    };
  }, [abierto, contenedor]);
}
