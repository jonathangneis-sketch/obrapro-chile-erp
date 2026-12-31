/**
 * Que ObraPro cargue sola la versión nueva cuando se publica.
 *
 * ── Por qué (31-dic-2026) ─────────────────────────────────────────────────────
 *
 * Una pestaña abierta (o una pantalla guardada para usar sin señal, ver
 * `public/sw.js`) seguía mostrando la versión con la que se cargó, aunque ya
 * hubiera otra publicada. El usuario veía «cosas que no aparecen» hasta que
 * recargaba a mano, y en el celular instalado eso no es obvio.
 *
 * ── Cómo, sin perder lo que el usuario está escribiendo ──────────────────────
 *
 *   · Cada `CADA_MS` (solo con la pestaña a la vista) y al volver a ella, se
 *     pregunta a `GET /api/version` qué commit está publicado.
 *   · Si es otro que el de esta página:
 *       – Recién abierta (menos de `GRACIA_APERTURA_MS`) y sin un campo con el
 *         foco: se recarga de inmediato. Es el caso «abrí y vi lo viejo».
 *       – Si no: el siguiente clic en un enlace del mismo sitio hace una carga
 *         completa en vez de un cambio de pantalla interno. Nada se interrumpe
 *         a mitad de un formulario.
 *   · En cada revisión el service worker se deja en la versión publicada; al
 *     cambiar de versión borra las pantallas guardadas de la anterior.
 *   · Nunca con escrituras por enviar o rechazadas (`cambiosPendientes`), ni
 *     sin señal: primero se ve el aviso de conexión.
 *
 * La versión propia sale de `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` (Vercel la
 * expone en el build si está activada «Automatically expose System Environment
 * Variables», como ya asume Sentry). Sin ella, la primera respuesta del
 * servidor queda como referencia: igual se detecta un despliegue posterior.
 */

import { leerCambios } from "@/lib/offline/cambiosPendientes";

export const RUTA_VERSION = "/api/version";
/** Cada cuánto se pregunta con la pestaña a la vista. */
export const CADA_MS = 10 * 60_000;
/** Ventana tras abrir la página en la que se recarga sin esperar un clic. */
export const GRACIA_APERTURA_MS = 20_000;
const TOPE_ESPERA_MS = 5_000;

/** Commit con el que se construyó esta página, o null si no se conoce. */
export function versionDelCliente(): string | null {
  const v = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.trim();
  return v ? v : null;
}

/** Solo un commit con forma de commit: nada que venga raro se usa. */
function esVersionValida(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{7,64}$/i.test(v);
}

export function esVersionNueva(propia: string | null, publicada: string | null): boolean {
  return esVersionValida(propia) && esVersionValida(publicada) && propia !== publicada;
}

/** Pregunta qué versión está publicada; null si no se pudo saber. */
export async function leerVersionPublicada(
  pedir: typeof fetch = globalThis.fetch,
): Promise<string | null> {
  const control = typeof AbortController !== "undefined" ? new AbortController() : undefined;
  const tope = setTimeout(() => control?.abort(), TOPE_ESPERA_MS);
  try {
    const res = await pedir(RUTA_VERSION, {
      cache: "no-store",
      credentials: "same-origin",
      signal: control?.signal,
    });
    if (!res.ok) return null;
    const cuerpo: unknown = await res.json();
    const v = (cuerpo as { version?: unknown } | null)?.version;
    return esVersionValida(v) ? v : null;
  } catch {
    return null;
  } finally {
    clearTimeout(tope);
  }
}

/** Enlace que conviene abrir con carga completa: mismo sitio, sin trucos. */
export function hrefParaCargaCompleta(
  evento: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "defaultPrevented" | "target">,
  origen: string,
): string | null {
  if (evento.defaultPrevented || evento.button !== 0) return null;
  if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return null;
  const objetivo = evento.target as Element | null;
  const enlace = objetivo && typeof objetivo.closest === "function" ? objetivo.closest("a[href]") : null;
  if (!enlace) return null;
  const destino = enlace.getAttribute("target");
  if ((destino && destino !== "_self") || enlace.hasAttribute("download")) return null;
  const crudo = enlace.getAttribute("href") ?? "";
  if (!crudo || crudo.startsWith("#")) return null;
  let url: URL;
  try {
    url = new URL(crudo, origen);
  } catch {
    return null;
  }
  if (url.origin !== origen) return null;
  if (!/^https?:$/.test(url.protocol)) return null;
  if (url.pathname.startsWith("/api/")) return null;
  return url.href;
}

export interface EntornoVigilante {
  versionPropia: string | null;
  leer: () => Promise<string | null>;
  /** Deja el service worker en la versión publicada (borra lo guardado viejo). */
  renovarServiceWorker: (version: string) => void;
  ahora: () => number;
  documento: Document;
  ventana: Window;
  /** ¿Hay algo que impide recargar ahora? */
  hayCambiosSinEnviar: () => boolean;
}

export interface Vigilante {
  revisar: () => Promise<void>;
  detener: () => void;
  /** Para pruebas: ¿ya se detectó una versión nueva? */
  hayVersionNueva: () => boolean;
}

function campoConFoco(documento: Document): boolean {
  const el = documento.activeElement as HTMLElement | null;
  if (!el || el === documento.body) return false;
  return (
    el.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)
  );
}

export function crearVigilante(entorno: EntornoVigilante): Vigilante {
  const { documento, ventana } = entorno;
  const inicio = entorno.ahora();
  let referencia = entorno.versionPropia;
  let nueva = false;
  let intervalo: ReturnType<typeof setInterval> | undefined;
  let detenido = false;

  const puedeRecargar = () =>
    ventana.navigator.onLine !== false && !entorno.hayCambiosSinEnviar();

  const alHacerClic = (evento: MouseEvent) => {
    if (!nueva || !puedeRecargar()) return;
    const href = hrefParaCargaCompleta(evento, ventana.location.origin);
    if (!href) return;
    evento.preventDefault();
    ventana.location.assign(href);
  };

  const marcarNueva = () => {
    if (nueva) return;
    nueva = true;
    documento.addEventListener("click", alHacerClic, true);
    const reciente = entorno.ahora() - inicio < GRACIA_APERTURA_MS;
    if (reciente && !campoConFoco(documento) && puedeRecargar()) {
      ventana.location.reload();
    }
  };

  const revisar = async () => {
    if (detenido || nueva) return;
    if (documento.visibilityState === "hidden") return;
    const publicada = await entorno.leer();
    if (!publicada) return;
    // El service worker sigue al servidor, no a esta pestaña.
    entorno.renovarServiceWorker(publicada);
    if (!referencia) {
      referencia = publicada;
      return;
    }
    if (esVersionNueva(referencia, publicada)) marcarNueva();
  };

  const alCambiarVisibilidad = () => {
    if (documento.visibilityState === "visible") void revisar();
  };

  documento.addEventListener("visibilitychange", alCambiarVisibilidad);
  intervalo = setInterval(() => void revisar(), CADA_MS);

  return {
    revisar,
    hayVersionNueva: () => nueva,
    detener: () => {
      detenido = true;
      if (intervalo) clearInterval(intervalo);
      intervalo = undefined;
      documento.removeEventListener("visibilitychange", alCambiarVisibilidad);
      documento.removeEventListener("click", alHacerClic, true);
    },
  };
}

let vigilanteActivo: Vigilante | null = null;

/** Arranca la vigilancia una sola vez por pestaña (solo en producción). */
export function vigilarVersionNueva(
  renovarServiceWorker: (version: string) => void,
): Vigilante | null {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  if (process.env.NODE_ENV !== "production") return null;
  if (vigilanteActivo) return vigilanteActivo;
  vigilanteActivo = crearVigilante({
    versionPropia: versionDelCliente(),
    leer: () => leerVersionPublicada(),
    renovarServiceWorker,
    ahora: () => Date.now(),
    documento: document,
    ventana: window,
    hayCambiosSinEnviar: () => {
      const c = leerCambios();
      return c.porEnviar > 0 || c.rechazados.length > 0;
    },
  });
  void vigilanteActivo.revisar();
  return vigilanteActivo;
}
