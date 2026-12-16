/**
 * ObraPro Chile — Limpieza de datos personales antes de enviar a Sentry (EST-05).
 *
 * Los textos de error pueden traer RUT, correos (el portal usa `rut@portal...`
 * como correo sintético), tokens y claves en URLs. Antes de que un evento salga
 * hacia Sentry se recorre y se tapan. Función pura, sin imports de Node:
 * sirve en servidor, Edge y navegador.
 */

const MARCA = "[oculto]";

/** RUT chileno con puntos (12.345.678-9) o sin ellos (12345678-9). */
const RE_RUT = /\b\d{1,2}(?:\.\d{3}){2}-[\dkK]\b|\b\d{7,8}-[\dkK]\b/g;
const RE_EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** Cabeceras "Bearer xxx" y tokens JWT (tres bloques base64url con puntos). */
const RE_BEARER = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const RE_JWT = /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g;
/** key=..., token=..., api_key=..., password=... en URLs o textos. */
const RE_PARAM_SECRETO =
  /\b(api[_-]?key|apikey|key|ticket|token|access_token|id_token|secret|password|passwd|pass|authorization|auth)=([^&\s"']+)/gi;
/** Claves largas típicas (sk-..., AIza..., hex de 32+). */
const RE_CLAVE_LARGA = /\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|[A-Fa-f0-9]{32,})\b/g;

/** Tapa datos personales y secretos dentro de un texto. */
export function limpiarTexto(texto: string): string {
  return texto
    .replace(RE_BEARER, (_m, tipo: string) => `${tipo} ${MARCA}`)
    .replace(RE_JWT, MARCA)
    .replace(RE_PARAM_SECRETO, (_m, nombre: string) => `${nombre}=${MARCA}`)
    .replace(RE_EMAIL, MARCA)
    .replace(RE_RUT, MARCA)
    .replace(RE_CLAVE_LARGA, MARCA);
}

const CABECERAS_SECRETAS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "proxy-authorization",
  "x-firebase-appcheck",
]);

/** Palabras que, como parte del nombre de una clave, indican dato personal o secreto. */
const PALABRAS_SECRETAS = new Set([
  "rut",
  "pass",
  "password",
  "passwd",
  "secret",
  "token",
  "authorization",
  "cookie",
  "email",
  "correo",
  "apikey",
  "ticket",
]);

/**
 * ¿El NOMBRE de la clave es sensible? Se separa por mayúsculas, guiones y
 * guiones bajos y se compara palabra por palabra: `rutTrabajador`, `RUT`,
 * `user_email`, `apiKey` sí; `ruta`, `route` o `tokenizer`... no (antes una
 * búsqueda de texto dejaba "ruta" siempre en "[oculto]").
 */
export function esClaveSecreta(nombre: string): boolean {
  const palabras = nombre
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((p) => p.toLowerCase());
  if (palabras.some((p) => PALABRAS_SECRETAS.has(p))) return true;
  return palabras.some(
    (p, i) => (p === "api" || p === "private") && palabras[i + 1] === "key",
  );
}

function limpiarValor(valor: unknown, profundidad: number): unknown {
  if (typeof valor === "string") return limpiarTexto(valor);
  if (valor === null || typeof valor !== "object") return valor;
  if (profundidad <= 0) return MARCA;
  if (Array.isArray(valor)) return valor.slice(0, 50).map((v) => limpiarValor(v, profundidad - 1));
  const salida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
    salida[k] = esClaveSecreta(k) && typeof v !== "object" ? MARCA : limpiarValor(v, profundidad - 1);
  }
  return salida;
}

/** Forma mínima de un evento de Sentry que tocamos (sin importar el SDK). */
interface EventoMinimo {
  message?: string;
  user?: Record<string, unknown>;
  request?: {
    url?: string;
    query_string?: unknown;
    cookies?: unknown;
    headers?: Record<string, unknown>;
    data?: unknown;
  };
  exception?: { values?: { value?: string; type?: string }[] };
  breadcrumbs?: { message?: string; data?: unknown }[];
  spans?: { description?: string; data?: unknown }[];
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  tags?: Record<string, unknown>;
  transaction?: string;
  [otro: string]: unknown;
}

/**
 * Limpia un evento de Sentry en el sitio y lo devuelve. Úsala en `beforeSend`
 * y en `beforeSendTransaction`. Nunca lanza: si algo falla, descarta los
 * campos peligrosos en vez de enviar el evento sin limpiar.
 */
export function limpiarEventoSentry<T extends object>(evento: T): T {
  const e = evento as EventoMinimo;
  try {
    // Usuario: solo identificadores internos (sin correo, IP ni nombre).
    if (e.user) {
      const { id, empresaId, rol } = e.user as { id?: unknown; empresaId?: unknown; rol?: unknown };
      e.user = {
        ...(id !== undefined && { id }),
        ...(empresaId !== undefined && { empresaId }),
        ...(rol !== undefined && { rol }),
      };
    }

    if (typeof e.message === "string") e.message = limpiarTexto(e.message);
    if (typeof e.transaction === "string") e.transaction = limpiarTexto(e.transaction);

    if (e.exception?.values) {
      for (const v of e.exception.values) {
        if (typeof v.value === "string") v.value = limpiarTexto(v.value);
      }
    }

    if (e.breadcrumbs) {
      for (const b of e.breadcrumbs) {
        if (typeof b.message === "string") b.message = limpiarTexto(b.message);
        if (b.data) b.data = limpiarValor(b.data, 4);
      }
    }

    // Spans de las transacciones: llevan la URL de cada fetch (p. ej. con ticket=).
    if (Array.isArray(e.spans)) {
      for (const s of e.spans) {
        if (typeof s.description === "string") s.description = limpiarTexto(s.description);
        if (s.data) s.data = limpiarValor(s.data, 4);
      }
    }

    if (e.request) {
      // Cuerpo y cookies nunca salen: pueden traer RUT, sueldos o claves.
      delete e.request.data;
      delete e.request.cookies;
      if (e.request.headers) {
        for (const nombre of Object.keys(e.request.headers)) {
          if (CABECERAS_SECRETAS.has(nombre.toLowerCase())) delete e.request.headers[nombre];
        }
        e.request.headers = limpiarValor(e.request.headers, 2) as Record<string, unknown>;
      }
      if (typeof e.request.url === "string") e.request.url = limpiarTexto(e.request.url);
      if (typeof e.request.query_string === "string") {
        e.request.query_string = limpiarTexto(e.request.query_string);
      } else if (e.request.query_string) {
        e.request.query_string = limpiarValor(e.request.query_string, 2);
      }
    }

    if (e.extra) e.extra = limpiarValor(e.extra, 4) as Record<string, unknown>;
    if (e.contexts) e.contexts = limpiarValor(e.contexts, 4) as Record<string, unknown>;
    if (e.tags) e.tags = limpiarValor(e.tags, 2) as Record<string, unknown>;
  } catch {
    delete e.request;
    delete e.extra;
    delete e.breadcrumbs;
    delete e.user;
  }
  return evento;
}
