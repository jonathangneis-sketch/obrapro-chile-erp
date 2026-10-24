/**
 * Recorrido de introducción: lógica pura (sin DOM ni React), con pruebas.
 */

export type ResultadoRecorrido = "completado" | "omitido";

export interface EstadoRecorrido {
  version: number;
  resultado: ResultadoRecorrido;
  /** ISO 8601. */
  fecha: string;
}

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface Tamano {
  ancho: number;
  alto: number;
}

/** Bajo este ancho la tarjeta se muestra como hoja de ancho completo. */
export const ANCHO_MOVIL_PX = 640;

/**
 * El recorrido arranca solo si el usuario nunca lo vio en esta versión.
 * Nunca arranca solo en un navegador automatizado (Playwright, pruebas de
 * capturas): taparía la pantalla y rompería esas pruebas.
 */
export function debeIniciarAutomaticamente(
  estado: EstadoRecorrido | null,
  opciones: { version: number; navegadorAutomatizado: boolean },
): boolean {
  if (opciones.navegadorAutomatizado) return false;
  if (!estado) return true;
  return !(estado.version >= opciones.version);
}

/** Se queda con el estado de versión más alta (local y remoto pueden diferir). */
export function estadoMasReciente(
  a: EstadoRecorrido | null,
  b: EstadoRecorrido | null,
): EstadoRecorrido | null {
  if (!a) return b;
  if (!b) return a;
  if (a.version !== b.version) return a.version > b.version ? a : b;
  return a.fecha >= b.fecha ? a : b;
}

/** Valida lo leído de almacenamiento (puede venir corrupto o de otra versión del código). */
export function normalizarEstado(raw: unknown): EstadoRecorrido | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const version =
    typeof r.version === "number" && Number.isFinite(r.version)
      ? r.version
      : null;
  const resultado =
    r.resultado === "completado" || r.resultado === "omitido"
      ? r.resultado
      : null;
  const fecha = typeof r.fecha === "string" ? r.fecha : null;
  if (version === null || resultado === null || fecha === null) return null;
  return { version, resultado, fecha };
}

/** Agranda el rectángulo del objetivo para que el resalte no quede pegado al borde. */
export function conHolgura(r: Rect, holgura = 6): Rect {
  return {
    top: r.top - holgura,
    left: r.left - holgura,
    width: r.width + holgura * 2,
    height: r.height + holgura * 2,
  };
}

/** Recorta el resalte a la pantalla, para que el marco no quede cortado en los bordes. */
export function recortarAVista(r: Rect, vista: Tamano, borde = 2): Rect {
  const top = Math.max(borde, r.top);
  const left = Math.max(borde, r.left);
  const bottom = Math.min(vista.alto - borde, r.top + r.height);
  const right = Math.min(vista.ancho - borde, r.left + r.width);
  return {
    top,
    left,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

/**
 * Elementos que deben cerrarse antes de que el recorrido arranque solo
 * (por ejemplo, el aviso de cookies, que en el celular tapa la barra inferior).
 */
export const SELECTOR_BLOQUEA_RECORRIDO = "[data-bloquea-recorrido]";

export type Lado = "abajo" | "arriba" | "derecha" | "izquierda";

export type PosicionTarjeta =
  | { modo: "centro" }
  | { modo: "hoja"; borde: "arriba" | "abajo"; margen: number }
  | { modo: "flotante"; top: number; left: number; lado: Lado };

const limitar = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), Math.max(min, max));

/**
 * Dónde dibujar la tarjeta junto al elemento resaltado.
 *
 * - Sin objetivo: centrada.
 * - Pantalla angosta: hoja de ancho completo en el borde opuesto al objetivo,
 *   para no taparlo (la barra móvil está abajo, así que la hoja sube).
 * - Escritorio: abajo, arriba, derecha o izquierda, el primero donde cabe;
 *   si no cabe en ninguno, el lado con más espacio, ajustado a la pantalla.
 */
export function calcularPosicion(
  objetivo: Rect | null,
  vista: Tamano,
  tarjeta: Tamano,
  margen = 16,
  separacion = 12,
): PosicionTarjeta {
  if (!objetivo) return { modo: "centro" };

  if (vista.ancho < ANCHO_MOVIL_PX) {
    const centroY = objetivo.top + objetivo.height / 2;
    return {
      modo: "hoja",
      borde: centroY > vista.alto / 2 ? "arriba" : "abajo",
      margen,
    };
  }

  const espacio: Record<Lado, number> = {
    abajo: vista.alto - (objetivo.top + objetivo.height) - separacion - margen,
    arriba: objetivo.top - separacion - margen,
    derecha:
      vista.ancho - (objetivo.left + objetivo.width) - separacion - margen,
    izquierda: objetivo.left - separacion - margen,
  };
  const necesita: Record<Lado, number> = {
    abajo: tarjeta.alto,
    arriba: tarjeta.alto,
    derecha: tarjeta.ancho,
    izquierda: tarjeta.ancho,
  };
  const orden: Lado[] = ["abajo", "arriba", "derecha", "izquierda"];
  const lado =
    orden.find((l) => espacio[l] >= necesita[l]) ??
    orden.reduce((mejor, l) =>
      espacio[l] - necesita[l] > espacio[mejor] - necesita[mejor] ? l : mejor,
    );

  const maxTop = vista.alto - tarjeta.alto - margen;
  const maxLeft = vista.ancho - tarjeta.ancho - margen;
  const centradoX = objetivo.left + objetivo.width / 2 - tarjeta.ancho / 2;
  const centradoY = objetivo.top + objetivo.height / 2 - tarjeta.alto / 2;

  let top: number;
  let left: number;
  switch (lado) {
    case "abajo":
      top = objetivo.top + objetivo.height + separacion;
      left = centradoX;
      break;
    case "arriba":
      top = objetivo.top - separacion - tarjeta.alto;
      left = centradoX;
      break;
    case "derecha":
      top = centradoY;
      left = objetivo.left + objetivo.width + separacion;
      break;
    case "izquierda":
      top = centradoY;
      left = objetivo.left - separacion - tarjeta.ancho;
      break;
  }
  return {
    modo: "flotante",
    lado,
    top: Math.round(limitar(top, margen, maxTop)),
    left: Math.round(limitar(left, margen, maxLeft)),
  };
}

/**
 * Siguiente índice de paso disponible en la dirección dada, o `null` si no
 * hay más. `disponible(i)` dice si el paso i se puede mostrar ahora.
 */
export function siguienteDisponible(
  desde: number,
  direccion: 1 | -1,
  total: number,
  disponible: (i: number) => boolean,
): number | null {
  for (let i = desde + direccion; i >= 0 && i < total; i += direccion) {
    if (disponible(i)) return i;
  }
  return null;
}
