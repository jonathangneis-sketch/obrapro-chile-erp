/**
 * Verificación de ID token de Firebase con comprobación de revocación CACHEADA.
 *
 * ── El problema que resuelve ─────────────────────────────────────────────────
 * `verifyIdToken(token, true)` (checkRevoked) hace que el Admin SDK consulte el
 * registro de `revokeRefreshTokens` en Google. Eso permite que un despido o un
 * robo de equipo corten el acceso de inmediato, en vez de esperar a que el token
 * expire por su cuenta (hasta 1 hora). Pero esa consulta cuesta una llamada de
 * red ADICIONAL por CADA request a una ruta sensible.
 *
 * ── La decisión ──────────────────────────────────────────────────────────────
 * Se cachea el veredicto de revocación por sesión (`uid` y `auth_time`) durante
 * 60 segundos: un ingreso nuevo de la misma persona no avala a los tokens
 * anteriores a la revocación. Es el
 * mismo compromiso que ya usa el resto del sistema para los claims (hasta 1 h de
 * desfase) pero mucho más apretado: la ventana de un token revocado que todavía
 * pasa una ruta sensible baja de 60 minutos a 60 segundos. A cambio, cada uid
 * paga la consulta de revocación a lo sumo una vez por minuto, no en cada
 * request.
 *
 * ── Qué NO se cachea ─────────────────────────────────────────────────────────
 * La FIRMA y los claims del token se verifican SIEMPRE (son locales, baratos y
 * no tienen por qué envejecer): lo único cacheado es "¿este uid fue revocado?".
 * Un token con firma inválida o expirado se rechaza igual, en el acto.
 *
 * ── Purga ────────────────────────────────────────────────────────────────────
 * El mapa se limpia solo: si al leer la entrada ya pasó la ventana, se descarta
 * y se vuelve a consultar. Además, si el cache supera `MAX_ENTRADAS` se vacía
 * entero — es un proceso de servidor de vida larga y no queremos que crezca sin
 * límite con la cantidad de usuarios vistos.
 */
import { adminAuth } from "@/lib/firebaseAdmin";

/** Cuánto dura el veredicto cacheado de "no revocado". */
export const VENTANA_CACHE_REVOCACION_MS = 60_000;

/** Tope de entradas; al superarlo se vacía el mapa completo. */
const MAX_ENTRADAS = 5_000;

interface EntradaRevocacion {
  /** Timestamp (ms) en que se obtuvo el veredicto. */
  verificadoEn: number;
}

/** uid -> último veredicto conocido (solo se guardan los NO revocados). */
const cache = new Map<string, EntradaRevocacion>();

/**
 * ¿Este uid fue verificado como NO revocado hace menos de la ventana?
 *
 * Exportada para los tests: permite comprobar la ventana sin tocar Firebase.
 */
export function enCacheRevocacion(uid: string, ahora = Date.now()): boolean {
  const entrada = cache.get(uid);
  if (!entrada) return false;
  if (ahora - entrada.verificadoEn >= VENTANA_CACHE_REVOCACION_MS) {
    cache.delete(uid);
    return false;
  }
  return true;
}

/** Marca el uid como verificado-no-revocado en este momento. */
export function marcarCacheRevocacion(uid: string, ahora = Date.now()): void {
  if (cache.size >= MAX_ENTRADAS) cache.clear();
  cache.set(uid, { verificadoEn: ahora });
}

/** Vacía la caché. Solo para tests y para un reinicio ordenado. */
export function limpiarCacheRevocacion(): void {
  cache.clear();
}

/**
 * Verifica un ID token de Firebase exigiendo que la sesión NO esté revocada,
 * con la comprobación de revocación cacheada por uid durante 60 s.
 *
 * Sustituye a `adminAuth().verifyIdToken(token, true)` en los puntos calientes,
 * para que la revocación siga siendo efectiva sin pagar una consulta de red en
 * cada request.
 */
export async function verificarTokenConRevocacion(idToken: string) {
  // Se verifica sin revocación primero: es local (JWKS en memoria) y
  // descarta tokens vencidos o falsos antes de gastar una llamada de red.
  const decoded = await adminAuth().verifyIdToken(idToken, false);

  // Si ya sabemos que esta sesión no está revocada (dentro de la ventana), listo.
  const sesion = decoded.auth_time ? `${decoded.uid}:${decoded.auth_time}` : decoded.uid;
  if (enCacheRevocacion(sesion)) {
    return decoded;
  }

  // Consulta real de revocación, una vez por uid por ventana.
  const revisado = await adminAuth().verifyIdToken(idToken, true);
  marcarCacheRevocacion(sesion);
  return revisado;
}
