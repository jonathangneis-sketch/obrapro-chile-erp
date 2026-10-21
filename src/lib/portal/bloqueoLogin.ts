/**
 * Bloqueo progresivo del login del Portal del Trabajador (Parte B, punto 3).
 *
 * El límite de 5 intentos por minuto por cuenta frena un ataque rápido, pero un
 * atacante paciente puede probar 5 claves cada minuto para siempre contra el RUT
 * de un compañero (el RUT no es secreto). Este bloqueo corta eso: 10 fallos en
 * 15 minutos bloquean la cuenta 15 minutos.
 *
 * Módulo PURO (sin Firebase): recibe el estado guardado y la hora, y devuelve
 * el estado nuevo. La persistencia vive en `PortalSeguridadRepository`.
 *
 * Se cuenta SOLO el fallo de contraseña. Un RUT que no existe, o con el dígito
 * verificador malo, no entra aquí: la clave del bloqueo es el RUT canónico y no
 * revela si la cuenta existe (se bloquea igual un RUT inventado).
 */

export const MAX_FALLOS = 10;
export const VENTANA_FALLOS_MS = 15 * 60_000;
export const DURACION_BLOQUEO_MS = 15 * 60_000;

export interface EstadoBloqueo {
  /** Marcas de tiempo (ms) de los fallos recientes. */
  fallos: number[];
  /** Si está en el futuro, la cuenta está bloqueada hasta ese instante (ms). */
  bloqueadoHasta?: number;
}

export const ESTADO_LIMPIO: EstadoBloqueo = { fallos: [] };

export function estaBloqueado(
  estado: EstadoBloqueo | null | undefined,
  ahora: number,
): { bloqueado: boolean; reintentarEnMs: number } {
  const hasta = estado?.bloqueadoHasta ?? 0;
  if (hasta > ahora) return { bloqueado: true, reintentarEnMs: hasta - ahora };
  return { bloqueado: false, reintentarEnMs: 0 };
}

/**
 * Anota un fallo de contraseña. `recienBloqueado` es true solo en el fallo que
 * cruza el umbral: es el momento de avisar al trabajador por correo, una sola
 * vez por bloqueo.
 */
export function registrarFallo(
  estado: EstadoBloqueo | null | undefined,
  ahora: number,
): { estado: EstadoBloqueo; recienBloqueado: boolean } {
  const actual = estado ?? ESTADO_LIMPIO;

  // Ya bloqueada: el fallo no extiende el bloqueo (si lo extendiera, el dueño de
  // la cuenta nunca podría volver a entrar mientras el atacante siga probando).
  if ((actual.bloqueadoHasta ?? 0) > ahora) {
    return { estado: actual, recienBloqueado: false };
  }

  const recientes = actual.fallos.filter((t) => ahora - t < VENTANA_FALLOS_MS);
  recientes.push(ahora);

  if (recientes.length >= MAX_FALLOS) {
    return {
      estado: { fallos: [], bloqueadoHasta: ahora + DURACION_BLOQUEO_MS },
      recienBloqueado: true,
    };
  }
  return { estado: { fallos: recientes }, recienBloqueado: false };
}

/** Texto único para el bloqueo: no distingue si la cuenta existe. */
export function mensajeBloqueo(reintentarEnMs: number): string {
  const minutos = Math.max(1, Math.ceil(reintentarEnMs / 60_000));
  return `Por seguridad bloqueamos los intentos por ${minutos} minuto${minutos === 1 ? "" : "s"}. Si no fuiste tú, avisa a Recursos Humanos.`;
}
