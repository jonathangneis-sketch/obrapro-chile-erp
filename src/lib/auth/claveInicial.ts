/**
 * Generación de la clave inicial del Portal del Trabajador (server-only).
 *
 * Es aleatoria a propósito. Antes se usaban los primeros 6 dígitos del RUT, que
 * cualquiera podía leer en la ficha o en la credencial de la obra. La clave se
 * muestra UNA sola vez a RRHH al habilitar/restablecer el acceso, y el portal
 * obliga a cambiarla en la primera sesión.
 *
 * Alfabeto sin caracteres que se confunden al dictarlos o escribirlos en un
 * celular (0/O, 1/I/l). Se garantiza al menos una letra y un dígito para que
 * cumpla la política de `validarClavePortal`.
 */
import { randomInt } from "node:crypto";

const LETRAS = "abcdefghjkmnpqrstuvwxyz";
const DIGITOS = "23456789";
const TODOS = LETRAS + DIGITOS;

export const LARGO_CLAVE_INICIAL = 8;

/** Mezcla Fisher-Yates usando `randomInt` (sin el sesgo de `%`). */
function mezclar(caracteres: string[]): string[] {
  for (let i = caracteres.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }
  return caracteres;
}

/**
 * Devuelve una clave inicial legible y aleatoria (por defecto 8 caracteres).
 * No se guarda en claro en ningún lado: se muestra a RRHH y se envía a Firebase
 * Auth como contraseña.
 */
export function generarClaveInicial(largo = LARGO_CLAVE_INICIAL): string {
  if (!Number.isInteger(largo) || largo < 4) {
    throw new Error(
      "El largo de la clave inicial debe ser un entero mayor o igual a 4.",
    );
  }

  const caracteres = [
    LETRAS[randomInt(LETRAS.length)],
    DIGITOS[randomInt(DIGITOS.length)],
  ];
  while (caracteres.length < largo) {
    caracteres.push(TODOS[randomInt(TODOS.length)]);
  }
  return mezclar(caracteres).join("");
}
