import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { esRutValido as esRutValidoCanonico, formatearRut as formatearRutCanonico } from "@/lib/rut";

/**
 * `twMerge` con la escala tipográfica del panel (1-ene-2027). Sin esto,
 * tailwind-merge no sabe que `text-caption`, `text-cuerpo`, `text-titulo` y
 * `text-display` son TAMAÑOS: los toma por colores y los borra cuando la misma
 * lista trae un color (`text-caption text-[var(--text-muted)]` quedaba sin tamaño).
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "cuerpo", "titulo", "display"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * @deprecated Usar `esRutValido` de `@/lib/rut`. Se mantiene por compatibilidad:
 * delega en el validador único para que no existan dos reglas de RUT distintas.
 */
export function validarRut(rut: string): boolean {
  return esRutValidoCanonico(rut);
}

/**
 * @deprecated Usar `formatearRut` de `@/lib/rut`. Se mantiene por compatibilidad.
 */
export function formatearRut(rut: string): string {
  return formatearRutCanonico(rut);
}
