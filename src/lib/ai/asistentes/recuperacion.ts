/**
 * ObraPro Chile — Recuperación léxica (BM25) en español, sin dependencias.
 *
 * Elige las páginas/fragmentos más relevantes de un expediente para una
 * pregunta, dentro de un presupuesto de caracteres de contexto.
 *
 * ── Punto de extensión: `Recuperador` ────────────────────────────────────────
 * Todo consumidor depende de la interfaz `Recuperador`, no de BM25. Una etapa
 * posterior puede enchufar embeddings (o un híbrido BM25 + vectores)
 * implementando `indexar` + `buscar` y pasándolo donde hoy se crea
 * `RecuperadorBM25`. NO se implementó aquí: no se puede probar contra el
 * proveedor sin llamadas reales.
 */

import { normalizarTexto } from "./citas";
import type { PaginaTexto } from "./tipos";

export interface ItemIndexable {
  /** Identificador único dentro del índice. */
  id: string;
  texto: string;
}

export interface ResultadoBusqueda {
  id: string;
  score: number;
}

export interface OpcionesBusqueda {
  /**
   * Términos adicionales (p. ej. sinónimos técnicos que propuso el asistente
   * al expandir la consulta). Pesan `pesoExtra` (0.6 por defecto) respecto de
   * los de la consulta original.
   */
  terminosExtra?: readonly string[];
  pesoExtra?: number;
}

/** Contrato que cumple cualquier recuperador (léxico, vectorial, híbrido). */
export interface Recuperador {
  indexar(items: readonly ItemIndexable[]): void | Promise<void>;
  buscar(
    consulta: string,
    k: number,
    opciones?: OpcionesBusqueda,
  ): ResultadoBusqueda[] | Promise<ResultadoBusqueda[]>;
}

// ── Texto: stopwords y stemming ligero ───────────────────────────────────────

const STOPWORDS = new Set(
  (
    "a al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bajo bien cada como con " +
    "contra cual cuales cuando de del desde donde dos e el ella ellas ellos en entre era eran es esa esas ese " +
    "eso esos esta estaba estan estar este esto estos fue fueron ha han hasta hay la las le les lo los mas me " +
    "mi mis mucho muy ni no nos nosotros o os otra otras otro otros para pero poco por porque que quien quienes " +
    "se sea sean segun ser si sin sobre son su sus tal tambien te tiene tienen todo todos tras tu tus un una " +
    "unas uno unos y ya yo cual cuanto cuantos cuanta cuantas debe deben puede pueden hacer segun dice dicen " +
    "indica indican menciona respecto sobre favor existe existen"
  ).split(/\s+/),
);

const SUFIJOS = [
  "amientos",
  "imientos",
  "amiento",
  "imiento",
  "aciones",
  "uciones",
  "adoras",
  "adores",
  "idades",
  "mente",
  "acion",
  "ucion",
  "ables",
  "ibles",
  "istas",
  "idad",
  "ador",
  "adora",
  "able",
  "ible",
  "ista",
  "ando",
  "iendo",
  "ados",
  "adas",
  "idos",
  "idas",
  "ado",
  "ada",
  "ido",
  "ida",
  "ces",
  "es",
  "os",
  "as",
  "s",
  "a",
  "o",
  "e",
] as const;

const MIN_RAIZ = 3;

/** Stemming ligero: quita un sufijo común del español conservando una raíz ≥ 3. */
export function raiz(palabra: string): string {
  if (palabra.length <= MIN_RAIZ || /\d/.test(palabra)) return palabra;
  for (const suf of SUFIJOS) {
    if (palabra.endsWith(suf) && palabra.length - suf.length >= MIN_RAIZ) {
      const base = palabra.slice(0, palabra.length - suf.length);
      // "luces" → "luz": la z cambia a c ante e/i.
      return suf === "ces" ? `${base}z` : base;
    }
  }
  return palabra;
}

/**
 * Términos de búsqueda de un texto: normalizados, sin stopwords, con raíz. Los
 * códigos tipo "NCh 433" / "NCh433" / "RIC 07" producen también la forma
 * pegada ("nch433"), para que ambas escrituras se encuentren.
 */
export function terminos(texto: string): string[] {
  const palabras = normalizarTexto(texto).split(" ").filter(Boolean);
  const salida: string[] = [];
  for (let i = 0; i < palabras.length; i++) {
    const p = palabras[i];
    const mixto = p.match(/^(\p{L}+)(\d+)$/u);
    if (mixto) {
      salida.push(p, raiz(mixto[1]), mixto[2]);
      continue;
    }
    if (/^\d+$/.test(p)) {
      salida.push(p);
      continue;
    }
    if (STOPWORDS.has(p)) continue;
    const r = raiz(p);
    salida.push(r);
    const sig = palabras[i + 1];
    if (sig && /^\d+$/.test(sig) && /^\p{L}+$/u.test(p) && p.length <= 5) {
      salida.push(`${p}${sig}`);
    }
  }
  return salida;
}

// ── BM25 ──────────────────────────────────────────────────────────────────────

interface DocIndexado {
  id: string;
  longitud: number;
  frecuencias: Map<string, number>;
}

/**
 * Okapi BM25 (k1 = 1.5, b = 0.75), en memoria. Reindexar reemplaza el índice.
 * Determinista: a igual score, gana el que se indexó primero.
 */
export class RecuperadorBM25 implements Recuperador {
  private docs: DocIndexado[] = [];
  private df = new Map<string, number>();
  private longitudMedia = 0;

  constructor(
    private readonly k1 = 1.5,
    private readonly b = 0.75,
  ) {}

  get tamano(): number {
    return this.docs.length;
  }

  indexar(items: readonly ItemIndexable[]): void {
    this.docs = [];
    this.df = new Map();
    let total = 0;
    for (const it of items) {
      const ts = terminos(it.texto);
      const frecuencias = new Map<string, number>();
      for (const t of ts) frecuencias.set(t, (frecuencias.get(t) ?? 0) + 1);
      for (const t of frecuencias.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      this.docs.push({ id: it.id, longitud: ts.length, frecuencias });
      total += ts.length;
    }
    this.longitudMedia = this.docs.length ? total / this.docs.length : 0;
  }

  buscar(
    consulta: string,
    k: number,
    opciones: OpcionesBusqueda = {},
  ): ResultadoBusqueda[] {
    if (this.docs.length === 0 || k <= 0) return [];
    const pesos = new Map<string, number>();
    for (const t of terminos(consulta)) pesos.set(t, (pesos.get(t) ?? 0) + 1);
    const pesoExtra = opciones.pesoExtra ?? 0.6;
    for (const extra of opciones.terminosExtra ?? []) {
      for (const t of terminos(extra)) {
        if (!pesos.has(t)) pesos.set(t, pesoExtra);
      }
    }
    if (pesos.size === 0) return [];

    const N = this.docs.length;
    const resultados: Array<ResultadoBusqueda & { orden: number }> = [];
    this.docs.forEach((d, orden) => {
      let score = 0;
      for (const [t, peso] of pesos) {
        const f = d.frecuencias.get(t);
        if (!f) continue;
        const dfT = this.df.get(t) ?? 0;
        const idf = Math.log(1 + (N - dfT + 0.5) / (dfT + 0.5));
        const norm =
          this.longitudMedia > 0
            ? 1 - this.b + (this.b * d.longitud) / this.longitudMedia
            : 1;
        score += peso * idf * ((f * (this.k1 + 1)) / (f + this.k1 * norm));
      }
      if (score > 0) resultados.push({ id: d.id, score, orden });
    });
    resultados.sort((x, y) => y.score - x.score || x.orden - y.orden);
    return resultados.slice(0, k).map(({ id, score }) => ({ id, score }));
  }
}

// ── Selección de páginas por presupuesto ──────────────────────────────────────

export type PaginaSeleccionada<T extends PaginaTexto> = T & { score: number };

export interface OpcionesSeleccion extends OpcionesBusqueda {
  /**
   * `entrada` (por defecto) = el mismo orden en que vinieron las páginas
   * (lectura natural: documento y página); `relevancia` = mejor primero.
   */
  orden?: "entrada" | "relevancia";
}

function elegir<T extends PaginaTexto>(
  paginas: readonly T[],
  indices: ReadonlyMap<string, number>,
  hallazgos: readonly ResultadoBusqueda[],
  presupuestoChars: number,
  orden: "entrada" | "relevancia",
): Array<PaginaSeleccionada<T>> {
  const elegidas: Array<{ idx: number; pagina: PaginaSeleccionada<T> }> = [];
  let usados = 0;
  for (const h of hallazgos) {
    const idx = indices.get(h.id);
    if (idx === undefined) continue;
    const p = paginas[idx];
    const largo = p.texto.length;
    if (usados + largo <= presupuestoChars) {
      elegidas.push({ idx, pagina: { ...p, score: h.score } });
      usados += largo;
    } else if (elegidas.length === 0) {
      // Nada cabe entera: mejor una página truncada que ninguna.
      elegidas.push({
        idx,
        pagina: { ...p, texto: p.texto.slice(0, presupuestoChars), score: h.score },
      });
      usados = presupuestoChars;
    }
  }
  if (orden === "entrada") elegidas.sort((a, b) => a.idx - b.idx);
  return elegidas.map((e) => e.pagina);
}

function candidatas<T extends PaginaTexto>(paginas: readonly T[]) {
  const items: ItemIndexable[] = [];
  const indices = new Map<string, number>();
  paginas.forEach((p, i) => {
    if (p.texto.trim().length === 0) return;
    items.push({ id: String(i), texto: p.texto });
    indices.set(String(i), i);
  });
  return { items, indices };
}

/**
 * Elige las páginas más relevantes (BM25) para `consulta` sin pasar de
 * `presupuestoChars` caracteres de texto. Va tomando por relevancia; una
 * página que no cabe entera se omite (nunca se corta a media página, así las
 * citas siguen siendo verificables), salvo que aún no haya ninguna elegida:
 * entonces se incluye truncada, para no devolver vacío.
 *
 * Genérica: `T` puede traer más campos (`documentoId`, `documento`…) que se
 * conservan; así funciona igual para un documento o para todo el expediente.
 * Páginas sin ninguna coincidencia léxica no se devuelven.
 */
export function seleccionarPaginas<T extends PaginaTexto>(
  consulta: string,
  paginas: readonly T[],
  presupuestoChars: number,
  opciones: OpcionesSeleccion = {},
): Array<PaginaSeleccionada<T>> {
  const { items, indices } = candidatas(paginas);
  if (items.length === 0 || presupuestoChars <= 0) return [];
  const bm25 = new RecuperadorBM25();
  bm25.indexar(items);
  const hallazgos = bm25.buscar(consulta, items.length, opciones);
  return elegir(paginas, indices, hallazgos, presupuestoChars, opciones.orden ?? "entrada");
}

/**
 * Igual que `seleccionarPaginas` pero con un `Recuperador` cualquiera
 * (embeddings, híbrido…), que puede ser asíncrono.
 */
export async function seleccionarPaginasCon<T extends PaginaTexto>(
  recuperador: Recuperador,
  consulta: string,
  paginas: readonly T[],
  presupuestoChars: number,
  opciones: OpcionesSeleccion = {},
): Promise<Array<PaginaSeleccionada<T>>> {
  const { items, indices } = candidatas(paginas);
  if (items.length === 0 || presupuestoChars <= 0) return [];
  await recuperador.indexar(items);
  const hallazgos = await recuperador.buscar(consulta, items.length, opciones);
  return elegir(paginas, indices, hallazgos, presupuestoChars, opciones.orden ?? "entrada");
}
