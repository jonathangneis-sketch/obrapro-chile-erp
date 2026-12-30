"use client";

/**
 * Estado de colapso del menú lateral global.
 *
 * El estado VIVE en `document.body.classList` (`sidebar-collapsed`), porque
 * `shell.css` lo usa para ajustar el ancho y ocultar las etiquetas sin
 * re-renderizar nada. La preferencia explícita del usuario se guarda en
 * localStorage con la clave `_v2`: la anterior (`obrapro_sidebar_collapsed`)
 * quedó con "true" guardado por un colapso automático que no correspondía
 * persistir, y dejaba el menú invisible sin forma de recuperarlo.
 *
 * Un solo módulo para el Sidebar, el SidebarToggle y el menú de la obra (que es el mismo panel), de
 * modo que nadie vuelva a escribir la clave a mano.
 */

import { useSyncExternalStore } from "react";

export const CLAVE_COLAPSO = "obrapro_sidebar_collapsed_v2";
export const CLASE_COLAPSADO = "sidebar-collapsed";

export function leerPreferenciaColapso(): boolean {
  try {
    return localStorage.getItem(CLAVE_COLAPSO) === "true";
  } catch {
    return false;
  }
}

export function guardarPreferenciaColapso(colapsado: boolean): void {
  try {
    localStorage.setItem(CLAVE_COLAPSO, String(colapsado));
  } catch {
    /* sin almacenamiento: la preferencia vive solo en esta sesión */
  }
}

/** ¿El menú global está colapsado ahora mismo (por preferencia o por contexto)? */
export function menuColapsado(): boolean {
  return document.body.classList.contains(CLASE_COLAPSADO);
}

/** Colapsa o expande el menú y recuerda la elección como preferencia. */
export function fijarColapso(colapsado: boolean): void {
  document.body.classList.toggle(CLASE_COLAPSADO, colapsado);
  guardarPreferenciaColapso(colapsado);
}

function suscribir(avisar: () => void): () => void {
  const observador = new MutationObserver(avisar);
  observador.observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observador.disconnect();
}

/** Estado reactivo de `body.sidebar-collapsed`. */
export function useMenuColapsado(): boolean {
  return useSyncExternalStore(suscribir, menuColapsado, () => false);
}

/** Media query reactiva (falsa en el servidor, para hidratar sin desajuste). */
export function useMediaQuery(consulta: string): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const mq = window.matchMedia(consulta);
      mq.addEventListener("change", avisar);
      return () => mq.removeEventListener("change", avisar);
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  );
}
