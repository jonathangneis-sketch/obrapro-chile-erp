/**
 * Bloqueo de pantalla por inactividad (reglas puras, sin Firebase ni DOM).
 *
 * Qué hace: si el equipo queda sin uso, la pantalla se bloquea y para volver
 * hay que escribir la contraseña de la MISMA cuenta. No cierra sesión y no
 * borra datos locales: los borradores y operaciones pendientes siguen ligados
 * al mismo uid.
 *
 * Dos reglas:
 *  - 30 minutos sin actividad humana → bloqueo.
 *  - 12 horas desde la última reautenticación → bloqueo, aunque haya estado
 *    activo todo el día. Usa `auth_time` del token (firmado por Google), no una
 *    hora guardada en el navegador, para que no se pueda estirar editando datos
 *    locales.
 *
 * Fallo seguro: si no hay `auth_time` válido, se bloquea.
 */

export const MINUTOS_INACTIVIDAD = 30;
export const IDLE_MS = MINUTOS_INACTIVIDAD * 60 * 1000;
export const TOPE_REAUTENTICACION_MS = 12 * 60 * 60 * 1000;
/** Cada cuánto se graba la actividad (evita escribir en cada movimiento). */
export const INTERVALO_REGISTRO_ACTIVIDAD_MS = 30 * 1000;

export type EstadoBloqueo =
  | "abierto"
  | "bloqueado_inactividad"
  | "bloqueado_tope";

export interface EntradaEstadoBloqueo {
  /** Momento actual en milisegundos (Date.now()). */
  ahoraMs: number;
  /** Última actividad guardada en este equipo para este uid; puede faltar. */
  ultimaActividadMs: number | null | undefined;
  /** `auth_time` del ID token en SEGUNDOS (Unix); puede faltar. */
  authTimeSeg: number | null | undefined;
}

/** Margen para relojes que no coinciden; más allá de esto la fecha se descarta. */
const TOLERANCIA_RELOJ_MS = 5 * 60 * 1000;

/**
 * Decide si la pantalla debe estar bloqueada.
 *
 * - Una actividad guardada con fecha futura (más de 5 min) se descarta: si se
 *   aceptara, editar el dato local la dejaría "fresca" para siempre.
 * - La referencia es la más reciente entre la actividad y `auth_time`: una
 *   reautenticación cuenta como actividad, así que no vuelve a bloquear al
 *   instante.
 * - Sin actividad guardada (p. ej. sesión anterior a esta versión) se usa
 *   `auth_time` como punto de partida.
 */
export function estadoBloqueo(
  entrada: EntradaEstadoBloqueo,
  limites: { idleMs: number; topeMs: number } = { idleMs: IDLE_MS, topeMs: TOPE_REAUTENTICACION_MS },
): EstadoBloqueo {
  const { ahoraMs, ultimaActividadMs, authTimeSeg } = entrada;

  if (!Number.isFinite(ahoraMs)) return "bloqueado_inactividad";

  if (
    typeof authTimeSeg !== "number" ||
    !Number.isFinite(authTimeSeg) ||
    authTimeSeg <= 0
  ) {
    return "bloqueado_tope";
  }
  const authTimeMs = authTimeSeg * 1000;
  if (ahoraMs - authTimeMs >= limites.topeMs) return "bloqueado_tope";

  const actividadValida =
    typeof ultimaActividadMs === "number" &&
    Number.isFinite(ultimaActividadMs) &&
    ultimaActividadMs > 0 &&
    ultimaActividadMs <= ahoraMs + TOLERANCIA_RELOJ_MS;
  const referencia = actividadValida
    ? Math.max(ultimaActividadMs, authTimeMs)
    : authTimeMs;

  if (ahoraMs - referencia >= limites.idleMs) return "bloqueado_inactividad";
  return "abierto";
}

/**
 * `auth_time` leído del token que Firebase ya tiene guardado en el equipo, sin
 * ir a la red. Sin señal y con el token vencido, `getIdTokenResult()` falla: sin
 * esta lectura se bloqueaba a quien acababa de usar el equipo y, sin red, no
 * podía desbloquear.
 */
export function authTimeGuardado(usuario: unknown): number | null {
  try {
    const guardado = (usuario as { toJSON?: () => unknown } | null)?.toJSON?.() as
      | { stsTokenManager?: { accessToken?: string } }
      | undefined;
    const cuerpo = guardado?.stsTokenManager?.accessToken?.split(".")[1];
    if (!cuerpo) return null;
    const claims = JSON.parse(atob(cuerpo.replace(/-/g, "+").replace(/_/g, "/"))) as { auth_time?: unknown };
    return typeof claims.auth_time === "number" ? claims.auth_time : null;
  } catch {
    return null;
  }
}

/** Si la última actividad grabada es antigua, conviene grabar una nueva. */
export function debeRegistrarActividad(
  ultimaRegistradaMs: number | null | undefined,
  ahoraMs: number,
): boolean {
  if (typeof ultimaRegistradaMs !== "number" || !Number.isFinite(ultimaRegistradaMs)) {
    return true;
  }
  return ahoraMs - ultimaRegistradaMs >= INTERVALO_REGISTRO_ACTIVIDAD_MS;
}

/** Clave de almacenamiento por cuenta: dos usuarios en el mismo equipo no se mezclan. */
export function claveActividad(uid: string): string {
  return `bloqueo:${uid}:ultimaActividad`;
}

/** Solo las cuentas con contraseña pueden desbloquear con contraseña. */
export function tieneContrasena(proveedores: readonly string[]): boolean {
  return proveedores.includes("password");
}

/**
 * Política de contraseña: la misma del cambio de contraseña del perfil
 * (12 caracteres, mayúscula, minúscula, número y símbolo). Devuelve el motivo
 * del rechazo o null si es válida.
 */
export function validarContrasenaNueva(
  contrasena: string,
  correo: string,
): string | null {
  if (contrasena.length < 12) return "Debe tener al menos 12 caracteres.";
  if (!/[A-Z]/.test(contrasena)) return "Debe incluir una letra mayúscula.";
  if (!/[a-z]/.test(contrasena)) return "Debe incluir una letra minúscula.";
  if (!/[0-9]/.test(contrasena)) return "Debe incluir un número.";
  if (!/[^A-Za-z0-9]/.test(contrasena)) return "Debe incluir un símbolo.";
  if (correo && contrasena.toLowerCase().includes(correo.split("@")[0].toLowerCase())) {
    return "No debe contener la parte inicial de tu correo.";
  }
  return null;
}

/**
 * Mensaje para quien está desbloqueando. Nunca desbloquea: solo describe el error.
 * Un error de red o de límite de intentos deja la pantalla bloqueada.
 */
export function mensajeErrorDesbloqueo(codigo: string | undefined): string {
  switch (codigo) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "La contraseña no es correcta.";
    case "auth/too-many-requests":
      return "Demasiados intentos. Espera unos minutos antes de reintentar.";
    case "auth/network-request-failed":
      return "Sin conexión. La pantalla seguirá bloqueada hasta que puedas volver a ingresar.";
    case "auth/user-disabled":
      return "Esta cuenta está deshabilitada. Contacta al administrador.";
    default:
      return "No se pudo desbloquear. Inténtalo de nuevo.";
  }
}
