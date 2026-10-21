/**
 * Normalización del identificador de acceso del Portal del Trabajador.
 *
 * Módulo PURO (sin Firebase, sin `node:crypto`) para poder usarlo igual en la
 * pantalla y en la ruta API.
 *
 * ── El portal se entra SOLO con RUT ──────────────────────────────────────────
 * Decisión de producto (2026-10-21): el trabajador entra únicamente con su RUT
 * y su contraseña. Se deja de aceptar el correo como identificador de acceso:
 * la mayoría de los trabajadores de obra no tienen correo propio, y aceptarlo
 * obligaba a mantener dos caminos de entrada (y a explicarle al trabajador cuál
 * era el suyo). El correo sigue existiendo en la ficha para RECIBIR avisos
 * (liquidaciones, contratos), pero no para entrar.
 *
 * ── Por qué el RUT es un problema para la seguridad ─────────────────────────
 * El RUT no es un secreto: está en la ficha, en el contrato y en la credencial
 * de la obra. Cualquiera que trabaje en la misma faena lo conoce. Por eso el
 * único secreto real es la contraseña, y por eso el rate-limit tiene que mirar
 * el RUT NORMALIZADO: la única forma de frenar la fuerza bruta contra la cuenta
 * de un compañero es contar los intentos por identidad, no por cómo la escriban.
 *
 * Ahora además se EXIGE el dígito verificador: antes el identificador ni se
 * validaba, así que `12.345.678-0` (DV incorrecto) llegaba hasta Firebase. Se
 * rechaza antes de gastar un intento del rate-limit o una consulta.
 */
import { normalizarRut, rutCompacto } from "@/lib/rut";

/** Dominio de las cuentas sintéticas creadas para trabajadores sin correo. */
export const DOMINIO_CUENTA_PORTAL = "@portal.obrapro.cl";

/**
 * Convierte el RUT que escribió el trabajador a la forma canónica con la que
 * Firebase Auth identifica su cuenta: `123456785@portal.obrapro.cl`.
 *
 * Acepta `12.345.678-5`, `12345678-5` y `123456785` (sin puntos ni guion), pero
 * SOLO si el dígito verificador es correcto. Devuelve `null` si no es un RUT
 * válido: así la ruta responde «RUT inválido» sin consultar Firebase siquiera.
 */
export function resolverIdentificadorPortal(input: unknown): string | null {
  const compacto = rutCompacto(input);
  if (!compacto) return null;
  return `${compacto}${DOMINIO_CUENTA_PORTAL}`;
}

/**
 * Forma canónica del RUT (`12345678-5`) para mensajes y registros.
 * `null` si no es válido.
 */
export function rutCanonicoPortal(input: unknown): string | null {
  return normalizarRut(input);
}
