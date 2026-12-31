/**
 * Fuentes de los indicadores económicos (UF, UTM, dólar, euro, IPC).
 *
 * Por qué existe (alerta 9-dic-2026): mindicador.cl dejó de responder desde
 * Vercel (timeout de 8 s, «fetch failed», HTTP 500) y el cron no pudo guardar
 * UF ni UTM durante varios días. Una sola fuente externa era un punto único de
 * falla. Orden de consulta, por indicador:
 *
 *   1. mindicador.cl (principal, sin llave), con reintentos.
 *   2. Serie ANUAL de UF y UTM: primero mindicador.cl (`/api/{uf|utm}/{año}`, otro
 *      endpoint de la misma fuente) y, si también cae, las tablas oficiales del SII
 *      (`fuenteSii.ts`, sin llave; es HTML, no API, y no se ha probado desde
 *      Vercel). Con la misma serie el cron guarda la UF por adelantado (ver
 *      `anticipado.ts`).
 *   3. api.cmfchile.cl (CMF, alterna): SOLO si existe la variable opcional
 *      `CMF_API_KEY` (la llave es gratuita, se pide en la CMF). Sin llave no se
 *      consulta y el error lo dice.
 *   4. Último valor conocido: lo resuelven los lectores (`getDelDia` retrocede
 *      hasta `DIAS_RETROCESO_MAXIMO` días) y lo marcan «desactualizado».
 *
 * Todo recibe `fetch` por parámetro para poder probarse sin red.
 *
 * Seguridad: la llave de la CMF viaja en la URL (así lo exige su API). Nunca se
 * incluye la URL ni la llave en los mensajes de error ni en los logs.
 */
import { consultarSerieSii } from "./fuenteSii";
import { valorVigente } from "./valorVigente";

export type CodigoIndicador = "uf" | "utm" | "dolar" | "euro" | "ipc";
export type FuenteIndicador = "mindicador.cl" | "serie anual (mindicador.cl o sii.cl)" | "api.cmfchile.cl";

export interface ValorIndicador {
  valor: number;
  fuente: FuenteIndicador;
}

export interface DepsFuentes {
  fetchFn?: typeof fetch;
  /** Llave opcional de la CMF. Sin llave, la fuente alterna no se consulta. */
  cmfApiKey?: string;
  /** Espera entre reintentos (se inyecta en los tests). */
  esperar?: (ms: number) => Promise<void>;
  /**
   * Consulta de la serie anual ya creada (con caché). El cron la crea una vez y
   * la reutiliza para el valor de hoy y para el guardado anticipado, así la
   * misma serie no se pide dos veces ni se suma tiempo de espera. Si falta, el
   * orquestador crea la suya.
   */
  serieAnual?: ConsultaSerieAnual;
}

/** Punto de una serie: día calendario chileno (YYYY-MM-DD) y valor > 0. */
export interface PuntoSerie {
  fecha: string;
  valor: number;
}

/** Serie anual de UF o UTM (memoizada por código y año). */
export type ConsultaSerieAnual = (codigo: CodigoSerieAnual, anio: string) => Promise<PuntoSerie[]>;
export type CodigoSerieAnual = "uf" | "utm";

export const TIMEOUT_CONSULTA_MS = 8_000;
export const ESPERA_REINTENTO_MS = 1_000;
export const INTENTOS_MINDICADOR = 3;
/** La serie anual es un respaldo: menos reintentos para no gastar el presupuesto del cron. */
export const INTENTOS_SERIE_ANUAL = 2;

const esperaReal = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Quita del texto cualquier rastro de la llave antes de mostrarlo o loguearlo. */
function sinLlave(texto: string, llave?: string): string {
  let t = texto.replace(/apikey=[^&\s"')]+/gi, "apikey=***");
  if (llave) t = t.split(llave).join("***");
  return t;
}

function esTimeout(e: unknown): boolean {
  const nombre = e instanceof Error ? e.name : "";
  return nombre === "TimeoutError" || nombre === "AbortError";
}

// ── Fuente 1: mindicador.cl ──────────────────────────────────────────────────

interface RespuestaMindicador {
  serie?: { fecha: string; valor: number }[];
}

export async function consultarMindicador(
  codigo: CodigoIndicador,
  fecha: string,
  fetchFn: typeof fetch = fetch,
): Promise<number> {
  let res: Response;
  try {
    res = await fetchFn(`https://mindicador.cl/api/${codigo}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_CONSULTA_MS),
    });
  } catch (e) {
    if (esTimeout(e)) {
      throw new Error(`mindicador.cl: ${codigo} no respondió en ${TIMEOUT_CONSULTA_MS / 1000} s`);
    }
    throw new Error(`mindicador.cl: ${codigo} → ${String(e)}`);
  }
  if (!res.ok) throw new Error(`mindicador.cl: ${codigo} → HTTP ${res.status}`);
  const json = (await res.json()) as RespuestaMindicador;
  // La UTM es mensual y la UF, diaria. Si la serie todavía no trae la del mes (o
  // del día) pedido, no se toma la anterior: se guardaría como OFICIAL y el 1 de
  // enero la nómina calcularía con la UTM de diciembre sin que nadie lo viera. Se
  // pasa a la serie anual y al SII, que tienen el mismo criterio.
  const largo = codigo === "utm" ? 7 : codigo === "uf" ? 10 : 0;
  const serie = json.serie?.filter(
    (e) => typeof e?.fecha === "string" && e.fecha.slice(0, largo) === fecha.slice(0, largo),
  );
  const valor = valorVigente(serie, fecha);
  if (valor === null) throw new Error(`mindicador.cl: sin valor de ${codigo} a ${fecha}`);
  return valor;
}

async function conReintentos<T>(
  tarea: () => Promise<T>,
  esperar: (ms: number) => Promise<void>,
  intentos = INTENTOS_MINDICADOR,
): Promise<T> {
  let ultimo: unknown;
  for (let intento = 1; intento <= intentos; intento++) {
    try {
      return await tarea();
    } catch (e) {
      ultimo = e;
      if (intento < intentos) await esperar(ESPERA_REINTENTO_MS);
    }
  }
  throw ultimo;
}

// ── Fuente 1b: mindicador.cl, serie anual ────────────────────────────────────

const FORMATO_DIA = /^\d{4}-\d{2}-\d{2}$/;
const formatoSantiago = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Santiago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Día calendario chileno (YYYY-MM-DD) de la fecha de una entrada de mindicador,
 * o null si no es una fecha confiable. La fuente manda la medianoche chilena en
 * UTC (`…T03:00:00.000Z` en verano, UTC-3; `…T04:00:00.000Z` en invierno, UTC-4).
 * Se pasa a hora de Santiago y SOLO se acepta si la hora local resultante está
 * entre 00:00 y 02:59 (el 01:00 aparece el día en que se adelanta el reloj, que
 * no tiene medianoche): así una fecha con otra hora («T00:00:00Z» = 21:00 del día
 * anterior, «T12:00:00Z») se descarta en vez de adivinar el día. Una fecha sin
 * hora («2026-12-31») se toma tal cual.
 */
export function diaChilenoDeFechaIso(fecha: unknown): string | null {
  if (typeof fecha !== "string") return null;
  const t = fecha.trim();
  if (FORMATO_DIA.test(t)) return Number.isNaN(Date.parse(`${t}T00:00:00Z`)) ? null : t;
  const ms = Date.parse(t);
  if (Number.isNaN(ms)) return null;
  const partes: Record<string, string> = {};
  for (const p of formatoSantiago.formatToParts(new Date(ms))) partes[p.type] = p.value;
  const hora = Number(partes.hour);
  if (!(hora >= 0 && hora <= 2)) return null;
  return `${partes.year}-${partes.month}-${partes.day}`;
}

/**
 * Lee con cuidado el cuerpo de `/api/{uf|utm}/{año}`: descarta lo que no sea
 * una entrada con fecha válida y valor numérico finito > 0 (texto, null, 0,
 * negativos, NaN). Ordena por día; si un día viene repetido gana el último.
 */
export function parsearSerieAnual(cuerpo: unknown): PuntoSerie[] {
  const serie = (cuerpo as { serie?: unknown } | null)?.serie;
  if (!Array.isArray(serie)) return [];
  const porDia = new Map<string, number>();
  for (const e of serie as { fecha?: unknown; valor?: unknown }[]) {
    const valor = e?.valor;
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) continue;
    const dia = diaChilenoDeFechaIso(e?.fecha);
    if (dia) porDia.set(dia, valor);
  }
  return [...porDia.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([fecha, valor]) => ({ fecha, valor }));
}

/** Una consulta (sin reintentos) de la serie anual. Nunca incluye llaves ni URL en el error. */
export async function consultarSerieAnual(
  codigo: CodigoSerieAnual,
  anio: string,
  fetchFn: typeof fetch = fetch,
): Promise<PuntoSerie[]> {
  let res: Response;
  try {
    res = await fetchFn(`https://mindicador.cl/api/${codigo}/${anio}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_CONSULTA_MS),
    });
  } catch (e) {
    if (esTimeout(e)) {
      throw new Error(`mindicador.cl: ${codigo} (serie ${anio}) no respondió en ${TIMEOUT_CONSULTA_MS / 1000} s`);
    }
    throw new Error(`mindicador.cl: ${codigo} (serie ${anio}) → ${String(e)}`);
  }
  if (!res.ok) throw new Error(`mindicador.cl: ${codigo} (serie ${anio}) → HTTP ${res.status}`);
  let cuerpo: unknown;
  try {
    cuerpo = await res.json();
  } catch {
    throw new Error(`mindicador.cl: ${codigo} (serie ${anio}) → respuesta que no es JSON`);
  }
  const puntos = parsearSerieAnual(cuerpo);
  if (puntos.length === 0) throw new Error(`mindicador.cl: ${codigo} (serie ${anio}) → sin valores válidos`);
  return puntos;
}

/**
 * Consulta de serie anual con reintentos acotados y caché por (código, año):
 * la segunda llamada reutiliza la misma promesa, resuelta o en vuelo.
 */
export function crearConsultaSerieAnual(
  fetchFn: typeof fetch = fetch,
  esperar: (ms: number) => Promise<void> = esperaReal,
): ConsultaSerieAnual {
  const cache = new Map<string, Promise<PuntoSerie[]>>();
  return (codigo, anio) => {
    const clave = `${codigo}/${anio}`;
    let p = cache.get(clave);
    if (!p) {
      p = conReintentos(() => consultarSerieAnual(codigo, anio, fetchFn), esperar, INTENTOS_SERIE_ANUAL).catch(
        async (errorMindicador: unknown) => {
          // mindicador.cl cayó por completo: respaldo oficial del SII (un solo intento).
          try {
            return await consultarSerieSii(codigo, anio, fetchFn);
          } catch (errorSii) {
            const texto = (e: unknown) => (e instanceof Error ? e.message : String(e));
            throw new Error(`${texto(errorMindicador)} | ${texto(errorSii)}`);
          }
        },
      );
      // Si nadie la espera todavía, que un rechazo no cuente como «sin manejar».
      p.catch(() => undefined);
      cache.set(clave, p);
    }
    return p;
  };
}

/**
 * Valor del día `fecha` según la serie anual, o null si la serie no lo trae.
 * Más estricto que `valorVigente`: este valor se guarda como OFICIAL del día,
 * así que no se arrastra el de un día o mes anterior. UF: la entrada de ese
 * mismo día. UTM: la del mismo mes (la serie trae una por mes, el día 1).
 */
export function valorDeSerieAnual(codigo: CodigoSerieAnual, serie: PuntoSerie[], fecha: string): number | null {
  let mejor: PuntoSerie | null = null;
  for (const p of serie) {
    if (codigo === "uf" ? p.fecha !== fecha : p.fecha.slice(0, 7) !== fecha.slice(0, 7) || p.fecha > fecha) continue;
    if (!mejor || p.fecha > mejor.fecha) mejor = p;
  }
  return mejor ? mejor.valor : null;
}

// ── Fuente 2: api.cmfchile.cl (requiere CMF_API_KEY) ─────────────────────────

/**
 * La CMF entrega números como texto con formato chileno («39.123,45»). También
 * se acepta «39123.45» por si el formato cambia. Devuelve null si no es número.
 */
export function parsearNumeroCmf(texto: unknown): number | null {
  if (typeof texto === "number") return Number.isFinite(texto) ? texto : null;
  if (typeof texto !== "string") return null;
  const t = texto.trim();
  if (!t) return null;
  const normal = t.includes(",")
    ? t.replace(/\./g, "").replace(",", ".")
    : /^\d+(\.\d{1,2})?$/.test(t)
      ? t
      : t.replace(/\./g, "");
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

/**
 * Valor del indicador a `fecha` según la CMF. Se pide el mes completo
 * (`/{recurso}/{año}/{mes}`) y se toma el valor vigente a esa fecha, igual que
 * con mindicador. La respuesta trae una lista bajo una clave que depende del
 * recurso («UFs», «UTMs», …): se toma la primera propiedad que sea lista.
 *
 * Nota de verificación: la forma de la URL y de la respuesta sigue la
 * documentación pública de la API de la CMF, pero NO se pudo probar contra el
 * servicio real desde el entorno de desarrollo (no hay llave ni salida a la
 * red). Probar con una llave real antes de depender de esta fuente.
 */
export async function consultarCmf(
  codigo: CodigoIndicador,
  fecha: string,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<number> {
  const [anio, mes] = fecha.split("-");
  const url =
    `https://api.cmfchile.cl/api-sbifv3/recursos_api/${codigo}/${anio}/${mes}` +
    `?apikey=${encodeURIComponent(apiKey)}&formato=json`;
  let res: Response;
  try {
    res = await fetchFn(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_CONSULTA_MS),
    });
  } catch (e) {
    if (esTimeout(e)) {
      throw new Error(`api.cmfchile.cl: ${codigo} no respondió en ${TIMEOUT_CONSULTA_MS / 1000} s`);
    }
    throw new Error(sinLlave(`api.cmfchile.cl: ${codigo} → ${String(e)}`, apiKey));
  }
  if (!res.ok) throw new Error(`api.cmfchile.cl: ${codigo} → HTTP ${res.status}`);
  const json = (await res.json()) as Record<string, unknown>;
  const lista = Object.values(json).find(Array.isArray) as
    | { Valor?: unknown; Fecha?: unknown }[]
    | undefined;
  const serie = (lista ?? []).flatMap((e) => {
    const valor = parsearNumeroCmf(e?.Valor);
    return valor !== null && typeof e?.Fecha === "string" ? [{ fecha: e.Fecha, valor }] : [];
  });
  const valor = valorVigente(serie, fecha);
  if (valor === null) throw new Error(`api.cmfchile.cl: sin valor de ${codigo} a ${fecha}`);
  return valor;
}

// ── Orquestador ──────────────────────────────────────────────────────────────

/**
 * Valor de un indicador probando las fuentes en orden. Si ninguna responde,
 * lanza un error que nombra el indicador y lo que dijo cada fuente (sin llaves).
 */
export async function obtenerIndicadorConRespaldo(
  codigo: CodigoIndicador,
  fecha: string,
  deps: DepsFuentes = {},
): Promise<ValorIndicador> {
  const fetchFn = deps.fetchFn ?? fetch;
  const esperar = deps.esperar ?? esperaReal;
  const errores: string[] = [];
  // UF, UTM, dólar y euro siempre son > 0. El IPC mensual puede ser 0 o negativo
  // (deflación): ahí basta con que sea un número.
  const positivo = (n: number) => Number.isFinite(n) && (codigo === "ipc" || n > 0);

  try {
    const valor = await conReintentos(() => consultarMindicador(codigo, fecha, fetchFn), esperar);
    if (positivo(valor)) return { valor, fuente: "mindicador.cl" };
    errores.push(`mindicador.cl: ${codigo} → valor no válido`);
  } catch (e) {
    errores.push(e instanceof Error ? e.message : String(e));
  }

  if (codigo === "uf" || codigo === "utm") {
    try {
      const consulta = deps.serieAnual ?? crearConsultaSerieAnual(fetchFn, esperar);
      const serie = await consulta(codigo, fecha.slice(0, 4));
      const valor = valorDeSerieAnual(codigo, serie, fecha);
      if (valor !== null && positivo(valor)) return { valor, fuente: "serie anual (mindicador.cl o sii.cl)" };
      errores.push(`mindicador.cl: ${codigo} (serie ${fecha.slice(0, 4)}) sin valor a ${fecha}`);
    } catch (e) {
      errores.push(e instanceof Error ? e.message : String(e));
    }
  }

  if (deps.cmfApiKey) {
    try {
      const valor = await consultarCmf(codigo, fecha, deps.cmfApiKey, fetchFn);
      if (positivo(valor)) return { valor, fuente: "api.cmfchile.cl" };
      errores.push(`api.cmfchile.cl: ${codigo} → valor no válido`);
    } catch (e) {
      errores.push(sinLlave(e instanceof Error ? e.message : String(e), deps.cmfApiKey));
    }
  } else {
    errores.push(`api.cmfchile.cl: ${codigo} no consultado (falta CMF_API_KEY)`);
  }
  throw new Error(errores.join(" | "));
}
