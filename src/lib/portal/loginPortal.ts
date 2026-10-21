/**
 * Normalización del identificador de acceso del Portal del Trabajador.
 *
 * Módulo PURO (sin Firebase, sin `node:crypto`) para poder usarlo igual en la
 * pantalla y en la ruta API. Existe porque el portal se entra con RUT **o** con
 * correo, y esa decisión no puede quedar solo en el navegador: si el servidor
 * no normaliza lo mismo, un atacante podría escribir el RUT de mil formas
 * distintas (`12.345.678-5`, `12345678-5`, `123456785`, con o sin puntos) y
 * cada forma sería una clave de rate-limit nueva — el límite por identificador
 * se esquivaría con solo cambiar los puntos.
 *
 * ── Por qué el RUT es un problema para la seguridad ─────────────────────────
 * El RUT no es un secreto: está en la ficha, en el contrato y en la credencial
 * de la obra. Cualquiera que trabaje en la misma faena lo conoce. Por eso el
 * único secreto real es la contraseña, y por eso el rate-limit tiene que mirar
 * el RUT NORMALIZADO: la única forma de frenar la fuerza bruta contra la cuenta
 * de un compañero es contar los intentos por identidad, no por cómo la escriban.
 */

/** Dominio de las cuentas sintéticas creadas para trabajadores sin correo. */
export const DOMINIO_CUENTA_PORTAL = "@portal.obrapro.cl";

/** Largo mínimo del identificador: por debajo no es ni un RUT ni un correo. */
const LARGO_MINIMO = 4;
/** Tope defensivo: nada legítimo pasa de aquí y evita claves gigantes en el rate-limit. */
const LARGO_MAXIMO = 160;

/** ¿Parece un RUT (solo dígitos y K, largo de RUT chileno)? */
function pareceRut(input: string): boolean {
  const soloNumerosYK = input.replace(/[^0-9Kk]/g, "").toUpperCase();
  if (soloNumerosYK.length < 7 || soloNumerosYK.length > 9) return false;
  // Con arroba es un correo, aunque tenga pinta de números (p. ej. 1234@x.cl).
  if (input.includes("@")) return false;
  return true;
}

/**
 * Convierte lo que escribió el trabajador a la forma canónica con la que
 * Firebase Auth identifica su cuenta.
 *
 * - Un RUT (`12.345.678-5`, `12345678-5`, `123456785`) → `123456785@portal.obrapro.cl`
 * - Un correo (`ana@personal.cl`) → tal cual, en minúsculas.
 *
 * Devuelve `null` si el texto no sirve ni como RUT ni como correo: así la ruta
 * responde «identificador inválido» sin consultar Firebase siquiera.
 */
export function resolverIdentificadorPortal(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const crudo = input.trim();
  if (crudo.length < LARGO_MINIMO || crudo.length > LARGO_MAXIMO) return null;

  if (pareceRut(crudo)) {
    const soloNumerosYK = crudo.replace(/[^0-9Kk]/g, "").toUpperCase();
    return `${soloNumerosYK}${DOMINIO_CUENTA_PORTAL}`;
  }

  const correo = crudo.toLowerCase();
  // Validación deliberadamente laxa: la validez definitiva la da Firebase
  // Auth. Aquí solo se descarta lo que claramente no es un correo, para no
  // gastar una consulta ni un intento del rate-limit en basura.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return null;
  return correo;
}
