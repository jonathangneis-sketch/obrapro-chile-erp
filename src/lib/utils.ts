import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { esRutValido as esRutValidoCanonico, formatearRut as formatearRutCanonico } from "@/lib/rut";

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
