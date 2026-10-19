/**
 * Reglas de la contraseña del Portal del Trabajador.
 *
 * Módulo PURO (sin `node:crypto`, sin Firebase) para poder usarlo en el
 * navegador y en el servidor con la misma respuesta. El servidor es el que
 * manda: la pantalla valida para avisar temprano, pero `/api/portal/clave`
 * vuelve a validar antes de tocar Firebase Auth.
 *
 * ── Por qué existe ────────────────────────────────────────────────────────────
 * La clave inicial de las cuentas creadas por RUT era los primeros 6 dígitos
 * del RUT. Eso no es un secreto: el RUT está en la ficha, en el contrato y en
 * la credencial de la obra. Cualquiera que lo conociera podía entrar a ver las
 * liquidaciones de esa persona. La clave inicial ahora es aleatoria y la
 * primera sesión obliga a cambiarla; estas reglas impiden que la nueva vuelva
 * a ser el RUT, una clave obvia o una secuencia trivial.
 */

/** Dominio de las cuentas sintéticas creadas para trabajadores sin correo. */
export const DOMINIO_CUENTA_PORTAL = "@portal.obrapro.cl";

export const LARGO_MINIMO_CLAVE = 8;
export const LARGO_MAXIMO_CLAVE = 72;

/** ¿La cuenta se creó con el RUT como identificador (correo sintético)? */
export function esCuentaDePortalPorRut(
  email: string | null | undefined,
): boolean {
  return (
    typeof email === "string" &&
    email.trim().toLowerCase().endsWith(DOMINIO_CUENTA_PORTAL)
  );
}

/**
 * ¿Esta sesión debe cambiar la clave antes de usar el portal?
 *
 * Los tokens nuevos traen `debeCambiarClave` explícito. Los antiguos no lo
 * traen: si la cuenta es sintética (creada por RUT), se asume que sí, porque
 * su clave pudo haber sido derivada del RUT. Es la decisión segura: bloquear
 * hasta que la cambie, no dejarla pasar por falta de un claim.
 */
export function requiereCambioClave(
  claims: Record<string, unknown> | null | undefined,
  email: string | null | undefined,
): boolean {
  if (!claims || claims.portal !== true) return false;
  if (claims.debeCambiarClave === true) return true;
  if (claims.debeCambiarClave === false) return false;
  return esCuentaDePortalPorRut(email);
}

const CLAVES_OBVIAS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "87654321",
  "11111111",
  "00000000",
  "22222222",
  "abc12345",
  "abcdefgh",
  "qwerty12",
  "qwerty123",
  "password",
  "password1",
  "password123",
  "admin1234",
  "obrapro1",
  "obrapro123",
  "portal123",
  "clave1234",
  "chile1234",
]);

/**
 * Normaliza para comparar sin depender de puntos, guiones ni mayúsculas.
 * No se usa para guardar: la contraseña se guarda tal como la escribió el
 * trabajador.
 */
function normalizar(valor: string): string {
  return valor.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export type ValidacionClave = { ok: true } | { ok: false; error: string };

/**
 * Valida una contraseña NUEVA. `rut` es opcional: cuando se conoce (ficha del
 * trabajador), se rechazan las claves derivadas de él.
 */
export function validarClavePortal(
  nueva: unknown,
  rut?: string | null,
): ValidacionClave {
  if (typeof nueva !== "string" || nueva.length === 0) {
    return { ok: false, error: "Escribe tu nueva contraseña." };
  }
  if (nueva.length < LARGO_MINIMO_CLAVE) {
    return {
      ok: false,
      error: `La contraseña debe tener al menos ${LARGO_MINIMO_CLAVE} caracteres.`,
    };
  }
  if (nueva.length > LARGO_MAXIMO_CLAVE) {
    return {
      ok: false,
      error: `La contraseña no puede tener más de ${LARGO_MAXIMO_CLAVE} caracteres.`,
    };
  }
  if (!/[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/.test(nueva) || !/\d/.test(nueva)) {
    return {
      ok: false,
      error: "La contraseña debe incluir al menos una letra y un número.",
    };
  }

  const limpia = normalizar(nueva);
  if (limpia.length < LARGO_MINIMO_CLAVE) {
    return {
      ok: false,
      error: "La contraseña debe incluir al menos una letra y un número.",
    };
  }
  if (CLAVES_OBVIAS.has(limpia)) {
    return {
      ok: false,
      error: "Esa contraseña es demasiado fácil de adivinar. Elige otra.",
    };
  }
  if (/^(.)\1+$/.test(limpia)) {
    return {
      ok: false,
      error: "La contraseña no puede ser el mismo carácter repetido.",
    };
  }

  const rutLimpio = (rut ?? "").replace(/[^0-9kK]/g, "").toLowerCase();
  if (
    rutLimpio.length >= 6 &&
    (rutLimpio.startsWith(limpia) || limpia.startsWith(rutLimpio))
  ) {
    return {
      ok: false,
      error:
        "No uses tu RUT ni los primeros dígitos de tu RUT como contraseña.",
    };
  }

  return { ok: true };
}
