/**
 * ObraPro Chile — fetch con tope de tiempo y corte automático (EST-09).
 *
 * Un `fetch` sin tiempo límite espera hasta que Vercel corta la función
 * (hasta 300 s). Si un proveedor externo (IA, Mercado Público, Upstash, el
 * login de Firebase) se cuelga, la pantalla del usuario se cuelga con él.
 *
 * Qué hace este archivo:
 *   · `fetchConTimeout`: igual que `fetch`, pero aborta pasado `timeoutMs` y
 *     lanza `ErrorTimeoutExterno` (mensaje en español, sin datos de la URL
 *     más que el nombre del servicio).
 *   · `soloCabeceras: true` (para respuestas en streaming): el tope vale solo
 *     hasta recibir las cabeceras; el cuerpo puede seguir llegando después.
 *   · Interruptor simple por servicio (`nombreServicio`): tras
 *     `UMBRAL_FALLAS` fallas seguidas (timeout, red o HTTP 5xx) el servicio
 *     queda "abierto" `ABIERTO_MS` y las llamadas fallan al instante con
 *     `ErrorCircuitoAbierto`, en vez de martillar a un proveedor caído. Pasado
 *     ese tiempo se deja pasar UNA llamada de prueba; si sale bien, se cierra.
 *     Es por instancia (memoria): en serverless es una ayuda, no un estado
 *     global. Sin `nombreServicio` no hay interruptor.
 *
 * Los errores 4xx NO cuentan como falla del proveedor (son culpa de la
 * solicitud). 429 tampoco: lo maneja quien llama (reintento / mensaje).
 */

export const TIMEOUT_POR_DEFECTO_MS = 10_000;
export const UMBRAL_FALLAS = 5;
export const ABIERTO_MS = 60_000;

export class ErrorTimeoutExterno extends Error {
  readonly servicio: string;
  readonly timeoutMs: number;
  constructor(servicio: string, timeoutMs: number) {
    super(`El servicio externo "${servicio}" no respondió en ${Math.round(timeoutMs / 1000)} s`);
    this.name = "ErrorTimeoutExterno";
    this.servicio = servicio;
    this.timeoutMs = timeoutMs;
  }
}

export class ErrorCircuitoAbierto extends Error {
  readonly servicio: string;
  constructor(servicio: string) {
    super(`El servicio externo "${servicio}" está en pausa temporal por fallas repetidas`);
    this.name = "ErrorCircuitoAbierto";
    this.servicio = servicio;
  }
}

export interface OpcionesFetchConTimeout {
  /** Tope en milisegundos. Por defecto 10 s. */
  timeoutMs?: number;
  /** Nombre del servicio (para el mensaje y el interruptor). Ej. "anthropic". */
  nombreServicio?: string;
  /** El tope aplica solo hasta recibir cabeceras (streaming). */
  soloCabeceras?: boolean;
  /** Activa el interruptor por servicio. Requiere `nombreServicio`. */
  conInterruptor?: boolean;
}

// ── Interruptor por servicio ─────────────────────────────────────────────────
interface EstadoInterruptor {
  fallasSeguidas: number;
  abiertoHasta: number;
  probando: boolean;
}
const interruptores = new Map<string, EstadoInterruptor>();

function estado(servicio: string): EstadoInterruptor {
  let e = interruptores.get(servicio);
  if (!e) {
    e = { fallasSeguidas: 0, abiertoHasta: 0, probando: false };
    interruptores.set(servicio, e);
  }
  return e;
}

function revisarInterruptor(servicio: string, ahora: number): void {
  const e = estado(servicio);
  if (e.abiertoHasta === 0) return;
  if (ahora < e.abiertoHasta) throw new ErrorCircuitoAbierto(servicio);
  // Venció la pausa: pasa UNA llamada de prueba; las demás siguen cortadas.
  if (e.probando) throw new ErrorCircuitoAbierto(servicio);
  e.probando = true;
}

function registrarResultado(servicio: string, ok: boolean, ahora: number): void {
  const e = estado(servicio);
  e.probando = false;
  if (ok) {
    e.fallasSeguidas = 0;
    e.abiertoHasta = 0;
    return;
  }
  e.fallasSeguidas += 1;
  if (e.fallasSeguidas >= UMBRAL_FALLAS) e.abiertoHasta = ahora + ABIERTO_MS;
}

/** Estado del interruptor de un servicio (para diagnóstico y pruebas). */
export function estadoInterruptor(servicio: string): { abierto: boolean; fallasSeguidas: number } {
  const e = interruptores.get(servicio);
  return {
    abierto: !!e && e.abiertoHasta > Date.now(),
    fallasSeguidas: e?.fallasSeguidas ?? 0,
  };
}

/** Solo para pruebas. */
export function reiniciarInterruptores(): void {
  interruptores.clear();
}

// ── fetch con tope ───────────────────────────────────────────────────────────
function combinarSenales(a: AbortSignal | undefined | null, b: AbortSignal): AbortSignal {
  if (!a) return b;
  if (typeof AbortSignal.any === "function") return AbortSignal.any([a, b]);
  return b;
}

export async function fetchConTimeout(
  url: string | URL,
  init: RequestInit = {},
  opciones: OpcionesFetchConTimeout = {},
): Promise<Response> {
  const timeoutMs = opciones.timeoutMs ?? TIMEOUT_POR_DEFECTO_MS;
  const servicio = opciones.nombreServicio ?? "externo";
  const usaInterruptor = !!opciones.conInterruptor && !!opciones.nombreServicio;
  const ahora = Date.now();

  if (usaInterruptor) revisarInterruptor(servicio, ahora);

  let senalTope: AbortSignal;
  let limpiar: () => void = () => undefined;
  if (opciones.soloCabeceras) {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), timeoutMs);
    senalTope = controlador.signal;
    limpiar = () => clearTimeout(temporizador);
  } else {
    senalTope = AbortSignal.timeout(timeoutMs);
  }
  const senal = combinarSenales(init.signal, senalTope);

  try {
    const res = await fetch(url, { ...init, signal: senal });
    limpiar();
    if (usaInterruptor) {
      registrarResultado(servicio, res.status < 500, Date.now());
    }
    return res;
  } catch (err) {
    limpiar();
    // ¿Venció NUESTRO tope (y no una cancelación del que llama)?
    const nombre = (err as { name?: string })?.name;
    const venció =
      (nombre === "TimeoutError" || nombre === "AbortError") &&
      senalTope.aborted &&
      !(init.signal && init.signal.aborted);
    // Si el que llamó canceló (p. ej. el usuario cerró la pestaña), NO es culpa
    // del proveedor: no cuenta como falla del interruptor. Se libera la
    // "llamada de prueba" sin sumar fallas.
    const cancelo = !!init.signal?.aborted;
    if (usaInterruptor) {
      if (cancelo) estado(servicio).probando = false;
      else registrarResultado(servicio, false, Date.now());
    }
    if (venció) throw new ErrorTimeoutExterno(servicio, timeoutMs);
    throw err;
  }
}
