/**
 * ObraPro Chile — Documentos para los asistentes: texto por página, detección
 * de PDFs escaneados, fragmentación, hash y armado de contexto.
 *
 * Todo es server-only (pdf-parse usa módulos de Node). Sin OCR: un PDF sin
 * capa de texto se declara "escaneado" y NO se analiza (principio 7).
 */

import { createHash } from "crypto";
import pdfParse from "pdf-parse";
import { ErrorAsistente, type PaginaTexto } from "./tipos";

/** Techo de páginas por documento (costo y tiempo). */
export const MAX_PAGINAS_PDF = 300;
/** Techo de tamaño de archivo PDF (mismo criterio que analizar-bases). */
export const MAX_BYTES_PDF = 15 * 1024 * 1024;
/** Bajo este número de caracteres no-espacio una página cuenta como "sin texto". */
export const MIN_CHARS_PAGINA_CON_TEXTO = 40;

export interface OpcionesExtraccion {
  maxPaginas?: number;
  maxBytes?: number;
}

/** Limpia el texto de una página: saltos de línea unificados, sin NUL ni exceso de líneas vacías. */
function limpiarTextoPagina(t: string): string {
  return t
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

interface ItemTexto {
  str: string;
  transform: number[];
}

/**
 * Extrae el texto de un PDF PÁGINA POR PÁGINA (pdf-parse con `pagerender`).
 * Devuelve una entrada por página (las vacías incluidas, con `texto: ""`),
 * numeradas desde 1. Los saltos de línea se conservan: lo que lleva guion al
 * final de línea ("cons-\ntrucción") lo entiende `citas.ts`.
 *
 * Lanza `ErrorAsistente`:
 *  - `entrada_muy_grande` si supera `maxBytes` (15 MB) o `maxPaginas` (300);
 *  - `documento_ilegible` si no se puede leer (dañado / con contraseña).
 */
export async function extraerPaginasPdf(
  buffer: Buffer | Uint8Array,
  opciones: OpcionesExtraccion = {},
): Promise<PaginaTexto[]> {
  const maxPaginas = opciones.maxPaginas ?? MAX_PAGINAS_PDF;
  const maxBytes = opciones.maxBytes ?? MAX_BYTES_PDF;
  // ⚠ pdf.js 1.x (el de pdf-parse) falla de forma intermitente con un `Buffer`
  // de Node ("bad XRef entry": las primeras llamadas del proceso fallan, o peor,
  // devuelve páginas vacías porque pdf-parse traga el error de cada página).
  // Con un `Uint8Array` plano y de ArrayBuffer propio funciona siempre. Por eso
  // se copia ANTES de parsear; no pasar el Buffer directo.
  const datos = new Uint8Array(buffer.byteLength);
  datos.set(buffer);

  if (datos.byteLength > maxBytes) {
    throw new ErrorAsistente(
      "entrada_muy_grande",
      `El PDF supera el límite de ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
  }

  const porPagina: string[] = [];
  let numPaginas = 0;
  try {
    const r = await pdfParse(datos as unknown as Buffer, {
      max: maxPaginas,
      pagerender: async (pageData: {
        pageIndex: number;
        getTextContent: (o: object) => Promise<{ items: ItemTexto[] }>;
      }) => {
        const contenido = await pageData.getTextContent({
          normalizeWhitespace: false,
          disableCombineTextItems: false,
        });
        let ultimaY: number | undefined;
        let texto = "";
        for (const item of contenido.items) {
          const y = item.transform[5];
          if (ultimaY === undefined || ultimaY === y) texto += item.str;
          else texto += `\n${item.str}`;
          ultimaY = y;
        }
        porPagina[pageData.pageIndex] = texto;
        return texto;
      },
    });
    numPaginas = r.numpages;
  } catch (err) {
    throw new ErrorAsistente(
      "documento_ilegible",
      "No se pudo leer el PDF. ¿Está dañado o protegido con contraseña?",
      { detalleInterno: err instanceof Error ? err.message : String(err) },
    );
  }

  // pdf-parse traga el error de cada página y deja "": si NINGUNA se pudo
  // renderizar no es un PDF sin texto, es un PDF que no se pudo leer.
  if (numPaginas > 0 && porPagina.filter((t) => t !== undefined).length === 0) {
    throw new ErrorAsistente(
      "documento_ilegible",
      "No se pudo leer el PDF. ¿Está dañado o protegido con contraseña?",
      { detalleInterno: "pdf-parse no renderizó ninguna página" },
    );
  }

  if (numPaginas > maxPaginas) {
    throw new ErrorAsistente(
      "entrada_muy_grande",
      `El PDF tiene ${numPaginas} páginas; el máximo es ${maxPaginas}.`,
    );
  }

  const total = Math.max(numPaginas, porPagina.length);
  return Array.from({ length: total }, (_, i) => ({
    pagina: i + 1,
    texto: limpiarTextoPagina(porPagina[i] ?? ""),
  }));
}

// ── Escaneados ────────────────────────────────────────────────────────────────

export interface ResultadoEscaneo {
  /** `true` = prácticamente sin capa de texto: requiere OCR; no analizar. */
  escaneado: boolean;
  /** `true` = tiene texto pero algunas páginas no (p. ej. planos o láminas escaneadas). */
  parcial: boolean;
  totalPaginas: number;
  paginasConTexto: number;
  /** Números de página sin texto útil (para avisar al usuario). */
  paginasSinTexto: number[];
  promedioCharsPorPagina: number;
}

const contarUtiles = (t: string) => t.replace(/\s/g, "").length;

/**
 * Decide si un PDF es escaneado (imágenes sin texto). Una página "tiene texto"
 * si trae ≥ 40 caracteres que no sean espacio. El documento es `escaneado` si
 * menos del 20 % de sus páginas tiene texto (una portada en blanco o una
 * lámina suelta no lo vuelven escaneado); `parcial` si faltan algunas.
 */
export function detectarEscaneado(
  paginas: readonly PaginaTexto[],
  opciones: { minCharsPagina?: number; proporcionMinima?: number } = {},
): ResultadoEscaneo {
  const minChars = opciones.minCharsPagina ?? MIN_CHARS_PAGINA_CON_TEXTO;
  const proporcionMinima = opciones.proporcionMinima ?? 0.2;
  const total = paginas.length;
  const sinTexto = paginas
    .filter((p) => contarUtiles(p.texto) < minChars)
    .map((p) => p.pagina);
  const conTexto = total - sinTexto.length;
  const suma = paginas.reduce((a, p) => a + contarUtiles(p.texto), 0);
  const escaneado = total === 0 || conTexto / total < proporcionMinima;
  return {
    escaneado,
    parcial: !escaneado && sinTexto.length > 0,
    totalPaginas: total,
    paginasConTexto: conTexto,
    paginasSinTexto: sinTexto,
    promedioCharsPorPagina: total === 0 ? 0 : Math.round(suma / total),
  };
}

/** Lanza `documento_escaneado` si el PDF no tiene texto utilizable. */
export function exigirTexto(
  paginas: readonly PaginaTexto[],
  nombreDocumento?: string,
): ResultadoEscaneo {
  const r = detectarEscaneado(paginas);
  if (r.escaneado) {
    throw new ErrorAsistente(
      "documento_escaneado",
      `${nombreDocumento ? `"${nombreDocumento}" ` : "El PDF "}no contiene texto seleccionable (parece escaneado). ` +
        "Sin OCR no se puede analizar: súbelo con texto seleccionable.",
    );
  }
  return r;
}

// ── Fragmentación ─────────────────────────────────────────────────────────────

export interface Fragmento {
  /** `p{pagina}-{orden}` — único dentro del documento. */
  id: string;
  /** Página de origen: un fragmento NUNCA cruza páginas (así toda cita es de una página). */
  pagina: number;
  orden: number;
  texto: string;
}

/** Corta `texto` en trozos ≤ `max`, prefiriendo párrafo > línea > frase > espacio. */
function cortar(texto: string, max: number): string[] {
  const partes: string[] = [];
  let resto = texto.trim();
  while (resto.length > max) {
    const ventana = resto.slice(0, max);
    const puntos = [
      ventana.lastIndexOf("\n\n"),
      ventana.lastIndexOf("\n"),
      ventana.lastIndexOf(". "),
      ventana.lastIndexOf(" "),
    ];
    let corte = puntos.find((p) => p >= max * 0.5) ?? -1;
    if (corte < 0) corte = max;
    else if (ventana.startsWith(". ", corte)) corte += 1;
    partes.push(resto.slice(0, corte).trim());
    resto = resto.slice(corte).trim();
  }
  if (resto) partes.push(resto);
  return partes.filter(Boolean);
}

/**
 * Parte cada página en fragmentos de hasta `maxChars` (para recuperación
 * léxica). Páginas vacías se omiten. Una página que cabe entera es 1 fragmento.
 */
export function fragmentar(
  paginas: readonly PaginaTexto[],
  maxChars: number,
): Fragmento[] {
  if (!(maxChars > 0)) throw new RangeError("maxChars debe ser > 0");
  const fragmentos: Fragmento[] = [];
  for (const p of paginas) {
    if (!p.texto.trim()) continue;
    cortar(p.texto, maxChars).forEach((texto, orden) => {
      fragmentos.push({ id: `p${p.pagina}-${orden}`, pagina: p.pagina, orden, texto });
    });
  }
  return fragmentos;
}

/**
 * Agrupa páginas CONSECUTIVAS en lotes de hasta `maxChars` (para repartir un
 * documento largo en varias llamadas al modelo). Una página que por sí sola
 * excede `maxChars` va en su propio lote, truncada.
 */
export function agruparPaginas(
  paginas: readonly PaginaTexto[],
  maxChars: number,
): PaginaTexto[][] {
  if (!(maxChars > 0)) throw new RangeError("maxChars debe ser > 0");
  const lotes: PaginaTexto[][] = [];
  let actual: PaginaTexto[] = [];
  let usados = 0;
  for (const p of paginas) {
    const pag = p.texto.length > maxChars ? { ...p, texto: p.texto.slice(0, maxChars) } : p;
    if (actual.length > 0 && usados + pag.texto.length > maxChars) {
      lotes.push(actual);
      actual = [];
      usados = 0;
    }
    actual.push(pag);
    usados += pag.texto.length;
  }
  if (actual.length > 0) lotes.push(actual);
  return lotes;
}

// ── Hash ──────────────────────────────────────────────────────────────────────

/**
 * SHA-256 (hex, 64 chars) del contenido. `sal` agrega partes a la clave
 * (versión del prompt, parámetros…): mismo contenido + misma versión ⇒ mismo
 * hash ⇒ no se vuelve a pagar (principio 7). Acepta texto, bytes o páginas.
 */
export function hashContenido(
  contenido: string | Buffer | Uint8Array | readonly PaginaTexto[],
  ...sal: string[]
): string {
  const h = createHash("sha256");
  if (typeof contenido === "string") h.update(contenido, "utf8");
  else if (Array.isArray(contenido)) {
    for (const p of contenido as readonly PaginaTexto[]) {
      h.update(`\u0001${p.pagina}\u0002${p.texto}`, "utf8");
    }
  } else h.update(contenido as Buffer | Uint8Array);
  for (const s of sal) h.update(`\u0003${s}`, "utf8");
  return h.digest("hex");
}

// ── Contexto para el modelo ───────────────────────────────────────────────────

/** Neutraliza marcadores falsos: el texto del documento no puede simular `[[PÁGINA n]]`. */
function neutralizarMarcadores(texto: string): string {
  return texto.replace(/\[\[/g, "[ [").replace(/\]\]/g, "] ]");
}

export interface OpcionesContexto {
  /** Si se entrega, antepone `[[DOCUMENTO id · nombre]]`. */
  documentoId?: string;
  documento?: string;
}

/**
 * Arma el texto que ve el modelo, con cada página marcada:
 *
 *   [[PÁGINA 3]]
 *   texto de la página 3…
 *
 * El modelo cita `pagina: 3`. Las páginas vacías se omiten. Los `[[`/`]]` que
 * traiga el documento se neutralizan para que no puedan falsificar marcadores.
 * Envuélvelo después con `envolverDocumento()` (seguridad.ts).
 */
export function armarContextoConPaginas(
  paginas: readonly PaginaTexto[],
  opciones: OpcionesContexto = {},
): string {
  const bloques: string[] = [];
  if (opciones.documentoId) {
    const nombre = opciones.documento ? ` · ${neutralizarMarcadores(opciones.documento)}` : "";
    bloques.push(`[[DOCUMENTO ${neutralizarMarcadores(opciones.documentoId)}${nombre}]]`);
  }
  for (const p of paginas) {
    if (!p.texto.trim()) continue;
    bloques.push(`[[PÁGINA ${p.pagina}]]\n${neutralizarMarcadores(p.texto.trim())}`);
  }
  return bloques.join("\n\n");
}
