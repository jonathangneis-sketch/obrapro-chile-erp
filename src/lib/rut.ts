/**
 * RUT chileno — única fuente de verdad.
 *
 * Antes había tres implementaciones distintas (`utils.ts`, `planNomina.ts` y
 * validaciones sueltas en componentes), cada una aceptando un formato distinto.
 * El login del portal aceptaba `12.345.678-0` (dígito verificador incorrecto)
 * porque el identificador nunca se validaba. Este módulo concentra el cálculo
 * del módulo 11 y las conversiones de formato.
 *
 * Puro: sin Firebase, sin `node:`. Se puede usar en cliente y en servidor.
 */

/** Quita todo lo que no sea dígito o K, sube a mayúsculas y saca ceros a la izquierda. */
export function limpiarRut(entrada: unknown): string {
  const limpio = String(entrada ?? "")
    .replace(/[^0-9Kk]/g, "")
    .toUpperCase();
  // Sacar ceros a la izquierda del cuerpo (pero no quedarse sin nada).
  return limpio.replace(/^0+(?=\d)/, "");
}

/**
 * Calcula el dígito verificador (módulo 11) del cuerpo de un RUT.
 * Devuelve `""` si el cuerpo no tiene sólo dígitos o está vacío.
 */
export function calcularDv(cuerpo: unknown): string {
  const c = String(cuerpo ?? "").replace(/[^0-9]/g, "");
  if (!c) return "";

  let suma = 0;
  let multiplo = 2;
  for (let i = c.length - 1; i >= 0; i--) {
    suma += multiplo * Number(c[i]);
    multiplo = multiplo < 7 ? multiplo + 1 : 2;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return "0";
  if (resto === 10) return "K";
  return String(resto);
}

/**
 * ¿Es un RUT chileno válido?
 *
 * Acepta con o sin puntos, con o sin guion, con K minúscula:
 *   `12.345.678-5`, `12345678-5`, `123456785`, `12345678-k`.
 * Exige un cuerpo de 7 u 8 dígitos (RUT ≥ 1.000.000) y rechaza los cuerpos
 * con todos los dígitos iguales (`11.111.111-1`, `00000000-0`), que pasan el
 * módulo 11 pero no existen como RUT reales.
 */
export function esRutValido(entrada: unknown): boolean {
  const limpio = limpiarRut(entrada);
  if (limpio.length < 2) return false;

  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);

  if (!/^\d{7,8}$/.test(cuerpo)) return false;
  // Todos los dígitos iguales (11111111, 22222222, …) no son RUT reales.
  if (/^(\d)\1+$/.test(cuerpo)) return false;

  return calcularDv(cuerpo) === dv;
}

/**
 * Formatea como `12.345.678-5`.
 * Si la entrada no es un RUT válido, devuelve lo que se pudo limpiar, sin
 * inventar dígito verificador (nunca "corrige" en silencio).
 */
export function formatearRut(entrada: unknown): string {
  const limpio = limpiarRut(entrada);
  if (limpio.length < 2) return limpio;

  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  const conPuntos = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${conPuntos}-${dv}`;
}

/**
 * Forma canónica `12345678-5` (sin puntos, con guion), o `null` si la entrada
 * no es un RUT válido. Es la forma que se guarda y con la que se compara.
 */
export function normalizarRut(entrada: unknown): string | null {
  if (!esRutValido(entrada)) return null;
  const limpio = limpiarRut(entrada);
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  return `${cuerpo}-${dv}`;
}

/** Forma compacta sin guion `123456785` (para llaves de mapa y correos sintéticos). */
export function rutCompacto(entrada: unknown): string | null {
  const canon = normalizarRut(entrada);
  return canon ? canon.replace("-", "") : null;
}

/**
 * RUT que se puede imprimir de un trabajador: el de la ficha; en registros
 * antiguos sin `rut`, el id del documento SOLO si de verdad es un RUT.
 * Devuelve "" antes que mostrar un id interno.
 */
export function rutDeFicha(rut: unknown, id?: unknown): string {
  const propio = typeof rut === "string" ? rut.trim() : "";
  if (propio && propio !== id) return propio;
  const clave = typeof id === "string" ? id.trim() : "";
  return /^\d{1,2}\.?\d{3}\.?\d{3}-?[\dkK]$/.test(clave) && esRutValido(clave) ? clave : "";
}
