/**
 * Bloqueo local de intentos de ingreso.
 *
 * Vive fuera de la página de login para que sea una unidad pequeña y
 * comprobable: la página solo la usa. No guarda datos personales, solo un
 * contador y la marca de tiempo del bloqueo en el navegador.
 */

export const LOGIN_LOCKOUT_KEY = "obrapro_login_attempts";
export const MAX_INTENTOS = 5;
export const LOCKOUT_MS = 60_000;

export interface EstadoIntentos {
  intentos: number;
  bloqueadoHasta: number;
}

export const ESTADO_INTENTOS_VACIO: EstadoIntentos = {
  intentos: 0,
  bloqueadoHasta: 0,
};

export function leerEstadoIntentos(
  almacen: Pick<Storage, "getItem"> | null = typeof window === "undefined"
    ? null
    : window.localStorage,
): EstadoIntentos {
  if (!almacen) return { ...ESTADO_INTENTOS_VACIO };
  try {
    const raw = almacen.getItem(LOGIN_LOCKOUT_KEY);
    if (!raw) return { ...ESTADO_INTENTOS_VACIO };
    const parsed = JSON.parse(raw) as Partial<EstadoIntentos>;
    return {
      intentos: Number(parsed?.intentos) || 0,
      bloqueadoHasta: Number(parsed?.bloqueadoHasta) || 0,
    };
  } catch {
    return { ...ESTADO_INTENTOS_VACIO };
  }
}

export function guardarEstadoIntentos(
  estado: EstadoIntentos,
  almacen: Pick<Storage, "setItem"> | null = typeof window === "undefined"
    ? null
    : window.localStorage,
): void {
  if (!almacen) return;
  almacen.setItem(LOGIN_LOCKOUT_KEY, JSON.stringify(estado));
}

/**
 * Registra un intento fallido y devuelve el estado resultante. Al llegar al
 * máximo, fija el bloqueo por `LOCKOUT_MS`.
 */
export function registrarIntentoFallido(
  anterior: EstadoIntentos,
  ahora: number = Date.now(),
): EstadoIntentos {
  const intentos = anterior.intentos + 1;
  if (intentos >= MAX_INTENTOS) {
    return { intentos, bloqueadoHasta: ahora + LOCKOUT_MS };
  }
  return { intentos, bloqueadoHasta: 0 };
}

export function segundosRestantes(
  estado: EstadoIntentos,
  ahora: number = Date.now(),
): number {
  if (estado.bloqueadoHasta <= ahora) return 0;
  return Math.ceil((estado.bloqueadoHasta - ahora) / 1000);
}
