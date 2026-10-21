/**
 * Validación de RUT chileno.
 *
 * Consolidado 2026-10-21: antes había seis implementaciones distintas del
 * módulo 11 en el repo (`utils.ts`, `planNomina.ts`, este archivo,
 * `abastecimientoService.ts`, `dtChileService.ts` y el formateo del SII), cada
 * una aceptando un formato distinto. Ahora todas delegan en `@/lib/rut`, que es
 * la única fuente de verdad.
 *
 * `validarRUT` se mantiene con su nombre por compatibilidad: los 21 sitios que
 * la importan siguen funcionando igual. La regla es la de `esRutValido`:
 * cuerpo de 7 u 8 dígitos y rechazo de los cuerpos con todos los dígitos
 * iguales (`11.111.111-1`, `00000000-0`), que pasan el módulo 11 pero no son
 * RUT reales.
 */
import { esRutValido, formatearRut } from "@/lib/rut";

export function validarRUT(rutSucio: string): boolean {
  return esRutValido(rutSucio);
}

export { formatearRut };
