/**
 * ObraPro Chile — Política de límites del Cerebro del expediente (pura).
 *
 * Los límites existen por tres razones, y cada constante dice cuál:
 *  - TAMAÑO DEL ARCHIVO: la subida pasa por una función serverless. En Vercel
 *    el cuerpo de una solicitud no puede pasar de 4,5 MB, así que el defecto
 *    es 4 MB. Un despliegue sin ese tope puede subirlo con
 *    `EXPEDIENTE_MAX_BYTES` (nunca sobre los 15 MB de `extraerPaginasPdf`).
 *  - COSTO DE LECTURA: cada pregunta lee las páginas de la obra (1 lectura de
 *    Firestore por página), por eso hay un techo de páginas por obra.
 *  - FIRESTORE: un documento no puede pasar de 1 MiB; el texto de una página
 *    se recorta (con aviso) bajo `maxBytesTextoPagina`.
 */

import type { CodigoErrorAsistente } from "@/lib/ai/asistentes/tipos";

export interface PoliticaLimites {
  maxBytesArchivo: number;
  maxPaginasPorDocumento: number;
  maxDocumentosPorObra: number;
  /** Suma de páginas con texto de todos los documentos de la obra. */
  maxPaginasPorObra: number;
  /** Bytes UTF-8 máximos del texto de una página (Firestore: 1 MiB por documento). */
  maxBytesTextoPagina: number;
  maxLargoTitulo: number;
  maxLargoVersion: number;
  /** Presupuesto de caracteres de documentos que se manda al modelo por pregunta. */
  presupuestoContextoChars: number;
  /** Mensajes que se guardan por conversación. */
  maxMensajesChat: number;
}

/** Tope duro: el que impone `extraerPaginasPdf`. */
export const MAX_BYTES_ABSOLUTO = 15 * 1024 * 1024;

export const LIMITES_POR_DEFECTO: PoliticaLimites = {
  maxBytesArchivo: 4_000_000,
  maxPaginasPorDocumento: 300,
  maxDocumentosPorObra: 40,
  maxPaginasPorObra: 2_000,
  maxBytesTextoPagina: 900 * 1024,
  maxLargoTitulo: 120,
  maxLargoVersion: 20,
  presupuestoContextoChars: 60_000,
  maxMensajesChat: 12,
};

/** Política con los ajustes de entorno aplicados (valores inválidos se ignoran). */
export function politicaDesdeEntorno(
  env: Readonly<Record<string, string | undefined>>,
): PoliticaLimites {
  const base = { ...LIMITES_POR_DEFECTO };
  const maxBytes = Number(env.EXPEDIENTE_MAX_BYTES);
  if (Number.isFinite(maxBytes) && maxBytes >= 100_000) {
    base.maxBytesArchivo = Math.min(Math.floor(maxBytes), MAX_BYTES_ABSOLUTO);
  }
  return base;
}

export type ResultadoValidacion =
  | { ok: true }
  | { ok: false; codigo: CodigoErrorAsistente; mensaje: string };

const mb = (bytes: number) =>
  (bytes / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 1 });

/** El archivo empieza con la firma `%PDF-` (en el primer KB, como lo acepta pdf.js). */
export function tieneFirmaPdf(bytes: Uint8Array): boolean {
  const cabecera = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  return cabecera.includes("%PDF-");
}

export interface EntradaSubida {
  nombreArchivo: string;
  mime: string;
  bytes: number;
  documentosActuales: number;
}

/** Validación previa a leer el archivo: tipo, tamaño y cupo de documentos. */
export function validarSubida(
  e: EntradaSubida,
  politica: PoliticaLimites = LIMITES_POR_DEFECTO,
): ResultadoValidacion {
  const nombreOk = /\.pdf$/i.test(e.nombreArchivo.trim());
  const mimeOk = e.mime === "application/pdf" || e.mime === "application/x-pdf";
  if (!nombreOk && !mimeOk) {
    return {
      ok: false,
      codigo: "solicitud_invalida",
      mensaje: "Solo se admiten archivos PDF con texto seleccionable.",
    };
  }
  if (e.bytes <= 0) {
    return { ok: false, codigo: "solicitud_invalida", mensaje: "El archivo está vacío." };
  }
  if (e.bytes > politica.maxBytesArchivo) {
    return {
      ok: false,
      codigo: "entrada_muy_grande",
      mensaje: `El archivo pesa ${mb(e.bytes)} MB y el máximo es ${mb(politica.maxBytesArchivo)} MB. Divide el PDF en partes (por ejemplo, un plano o una sección por archivo).`,
    };
  }
  if (e.documentosActuales >= politica.maxDocumentosPorObra) {
    return {
      ok: false,
      codigo: "solicitud_invalida",
      mensaje: `La obra ya tiene ${politica.maxDocumentosPorObra} documentos, que es el máximo. Elimina alguno que ya no uses.`,
    };
  }
  return { ok: true };
}

/** Validación posterior a extraer el texto: páginas del documento y de la obra. */
export function validarPaginas(
  paginasDocumento: number,
  paginasConTextoActuales: number,
  paginasConTextoNuevas: number,
  politica: PoliticaLimites = LIMITES_POR_DEFECTO,
): ResultadoValidacion {
  if (paginasDocumento > politica.maxPaginasPorDocumento) {
    return {
      ok: false,
      codigo: "entrada_muy_grande",
      mensaje: `El PDF tiene ${paginasDocumento} páginas y el máximo es ${politica.maxPaginasPorDocumento}. Divídelo en partes.`,
    };
  }
  if (paginasConTextoActuales + paginasConTextoNuevas > politica.maxPaginasPorObra) {
    const libres = Math.max(0, politica.maxPaginasPorObra - paginasConTextoActuales);
    return {
      ok: false,
      codigo: "solicitud_invalida",
      mensaje: `Con este archivo la obra superaría las ${politica.maxPaginasPorObra.toLocaleString("es-CL")} páginas consultables (quedan ${libres.toLocaleString("es-CL")}). Elimina documentos que ya no uses.`,
    };
  }
  return { ok: true };
}

const CODIFICADOR = new TextEncoder();

export interface TextoRecortado {
  texto: string;
  recortado: boolean;
  bytesOriginales: number;
}

/**
 * Recorta `texto` para que ocupe como máximo `maxBytes` en UTF-8, sin partir
 * un carácter ni (si se puede) una palabra. NO agrega marcas al texto: el
 * aviso va en `recortado` (la página lo guarda y la UI lo muestra), para que
 * ninguna cita se verifique contra un texto que el documento no contiene.
 */
export function recortarTexto(texto: string, maxBytes: number): TextoRecortado {
  const bytesOriginales = CODIFICADOR.encode(texto).length;
  if (bytesOriginales <= maxBytes) return { texto, recortado: false, bytesOriginales };

  // Búsqueda binaria del mayor prefijo (en unidades UTF-16) que cabe.
  let lo = 0;
  let hi = texto.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (CODIFICADOR.encode(texto.slice(0, mid)).length <= maxBytes) lo = mid;
    else hi = mid - 1;
  }
  let corte = lo;
  // No dejar un sustituto alto huérfano (emoji partido).
  const ultimo = texto.charCodeAt(corte - 1);
  if (ultimo >= 0xd800 && ultimo <= 0xdbff) corte -= 1;
  // Preferir cortar en un espacio si está cerca del final.
  const espacio = texto.lastIndexOf(" ", corte);
  const salto = texto.lastIndexOf("\n", corte);
  const mejor = Math.max(espacio, salto);
  if (mejor >= corte * 0.9) corte = mejor;
  return { texto: texto.slice(0, corte).trimEnd(), recortado: true, bytesOriginales };
}
