/**
 * ObraPro Chile — Citas verificables de los asistentes (principio 2).
 *
 * Toda afirmación de la IA sobre un documento lleva una cita
 * `{documentoId, documento, pagina, cita}`. Aquí el SERVIDOR comprueba que el
 * extracto `cita` aparezca de verdad en el texto de esa página. Si no aparece,
 * la cita se marca `verificada:false` y la UI la muestra como "No verificada":
 * nunca se oculta ni se presenta como cierta.
 *
 * Qué se tolera (el texto sale de un PDF y el modelo copia con errores):
 *  - mayúsculas/minúsculas, tildes (la `ñ` se conserva: "año" ≠ "ano"),
 *    espacios múltiples, saltos de línea, puntuación, comillas y guiones;
 *  - guiones de corte de línea del PDF ("cons-\ntrucción" = "construcción");
 *  - en citas largas, 1 palabra de diferencia (8-14 palabras) o 2 (≥15).
 *
 * Qué NO se tolera:
 *  - citas triviales (< 4 palabras): no son verificables, "el plazo" aparece
 *    en cualquier página;
 *  - cambiar una cifra o quitar una negación: aunque la cita sea larga, una
 *    palabra con dígitos ("30" vs "60") o "no/sin/ni/nunca…" debe coincidir
 *    exacta. Aceptar "plazo de 60 días" como cita de "plazo de 30 días" sería
 *    justo el error que este verificador existe para atrapar;
 *  - recortar una negación: si el extracto aparece pero justo antes dice
 *    "no", "sin", "ni"… y la cita arranca después, no es fiel al documento;
 *  - que el extracto esté en OTRA página: se marca no verificada y se informa
 *    `paginaEncontrada` para que la UI pueda corregir el enlace.
 *
 * Una cita puede usar "..." / "…" / "[...]" para saltar texto: cada fragmento
 * (≥ 3 palabras) debe aparecer en la página, y el total sumar ≥ 4 palabras.
 * Una cita exacta puede cruzar el salto entre la página p y la p+1 (se
 * verifica contra el final de p y el inicio de p+1; debe empezar en p).
 */

import { z } from "zod";
import type { PaginaTexto } from "./tipos";

/** Cita tal como la produce el modelo (campos del esquema de salida). */
export interface Cita {
  documentoId: string;
  /** Nombre legible del documento (para mostrar). */
  documento: string;
  /** Página (desde 1) donde el modelo dice que está el extracto. */
  pagina: number;
  /** Extracto textual del documento. */
  cita: string;
}

/**
 * Esquema zod de una cita, para incluir en los esquemas de salida de los
 * asistentes (`esquemaGeminiDesdeZod` conserva las descripciones, que son las
 * instrucciones al modelo). `documentoId` es el id que el servidor puso en el
 * prompt (`[[DOCUMENTO id · nombre]]`); el modelo debe copiarlo, no inventarlo.
 */
export const CitaSchema = z.object({
  documentoId: z
    .string()
    .describe("Id del documento tal como aparece en la marca [[DOCUMENTO id · nombre]]."),
  documento: z.string().describe("Nombre del documento tal como aparece en la marca."),
  pagina: z
    .number()
    .int()
    .min(1)
    .describe("Número de la marca [[PÁGINA n]] donde está el extracto."),
  cita: z
    .string()
    .describe(
      "Extracto TEXTUAL (copiado literalmente, 4 palabras o más, sin parafrasear) que respalda la afirmación.",
    ),
});

export type MotivoNoVerificada =
  | "vacia"
  | "trivial"
  | "documento_inexistente"
  | "pagina_inexistente"
  | "no_aparece"
  | "otra_pagina"
  /** El extracto aparece, pero la palabra anterior es una negación que la cita omite. */
  | "negacion_omitida";

export interface ResultadoVerificacion {
  verificada: boolean;
  /** `exacta` = igual tras normalizar; `aproximada` = con 1-2 palabras de diferencia. */
  coincidencia?: "exacta" | "aproximada";
  /** Palabras que difieren (0 si exacta). */
  diferencias?: number;
  motivo?: MotivoNoVerificada;
  /** Si `motivo === "otra_pagina"`: la página donde sí aparece. */
  paginaEncontrada?: number;
  /** Texto REAL del documento que respalda la cita (para mostrar en la UI). */
  extracto?: string;
}

export type CitaVerificada = Cita & ResultadoVerificacion;

/** Documentos disponibles para verificar, por `documentoId`. */
export type DocumentosPorId =
  | Map<string, readonly PaginaTexto[]>
  | Record<string, readonly PaginaTexto[]>;

/** Mínimo de palabras para que una cita sea verificable. */
export const MIN_PALABRAS_CITA = 4;
/** Mínimo de palabras por fragmento cuando la cita usa "...". */
const MIN_PALABRAS_FRAGMENTO = 3;
const MAX_CHARS_EXTRACTO = 400;
/** Costo "infinito" de editar una palabra crítica (cifras, negaciones). */
const INF = 1_000;

const NEGACIONES = new Set([
  "no",
  "ni",
  "sin",
  "nunca",
  "jamas",
  "ningun",
  "ninguna",
  "ninguno",
  "ningunos",
  "ningunas",
  "salvo",
  "excepto",
  "tampoco",
]);

// ── Normalización ─────────────────────────────────────────────────────────────

const RE_PALABRA =
  /[\p{L}\p{N}\p{M}]+(?:(?:[-‐‑]\s*\n\s*|­)[\p{L}\p{N}\p{M}]+)*/gu;
const RE_ELIPSIS = /\s*(?:\[\s*(?:\.{3}|…)\s*\]|\.{3,}|…)\s*/;

/** Minúsculas, sin tildes (conserva la ñ), sin guiones de corte de línea. */
function normalizarPalabra(raw: string): string {
  return raw
    .replace(/[-‐‑­\s]/g, "")
    .normalize("NFKC")
    .toLowerCase()
    .normalize("NFD")
    .replace(/(?<!n)\p{M}+/gu, "")
    .normalize("NFC");
}

/**
 * Normaliza un texto para comparar o indexar: minúsculas, sin tildes (la `ñ`
 * se conserva), guiones de corte de línea unidos, y toda puntuación/espacio
 * colapsado a un solo espacio. Devuelve las palabras separadas por " ".
 */
export function normalizarTexto(texto: string): string {
  return tokenizar(texto)
    .map((t) => t.norm)
    .filter(Boolean)
    .join(" ");
}

interface Token {
  norm: string;
  /** Offsets en el texto ORIGINAL (para devolver el extracto real). */
  inicio: number;
  fin: number;
}

function tokenizar(texto: string): Token[] {
  const tokens: Token[] = [];
  for (const m of texto.matchAll(RE_PALABRA)) {
    const norm = normalizarPalabra(m[0]);
    if (norm) tokens.push({ norm, inicio: m.index, fin: m.index + m[0].length });
  }
  return tokens;
}

/** Cantidad de palabras de un texto (misma definición que usa el verificador). */
export function contarPalabras(texto: string): number {
  return tokenizar(texto).length;
}

// ── Búsqueda dentro de una página ─────────────────────────────────────────────

interface PaginaIndexada {
  pagina: number;
  texto: string;
  tokens: Token[];
  /** Palabras concatenadas sin separador. */
  plano: string;
  /** Posición de inicio de cada token dentro de `plano`. */
  inicios: number[];
}

function indexarPagina(p: PaginaTexto): PaginaIndexada {
  const tokens = tokenizar(p.texto);
  const inicios: number[] = [];
  let plano = "";
  for (const t of tokens) {
    inicios.push(plano.length);
    plano += t.norm;
  }
  return { pagina: p.pagina, texto: p.texto, tokens, plano, inicios };
}

function extractoDe(texto: string, inicio: number, fin: number): string {
  let s = texto
    .slice(inicio, fin)
    .replace(/([\p{L}\p{N}])[-‐‑]\s*\n\s*/gu, "$1")
    .replace(/­/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > MAX_CHARS_EXTRACTO) s = `${s.slice(0, MAX_CHARS_EXTRACTO - 1)}…`;
  return s;
}

interface Coincidencia {
  tipo: "exacta" | "aproximada";
  diferencias: number;
  extracto: string;
  /** La palabra previa a la coincidencia es una negación que la cita no incluye. */
  negacionOmitida?: boolean;
}

/** Índice de la palabra que contiene la posición `pos` de `plano`. */
function tokenEn(inicios: number[], pos: number): number {
  let lo = 0;
  let hi = inicios.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (inicios[mid] <= pos) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

const tieneDigito = (w: string) => /\d/.test(w);

/** ¿La palabra anterior a `tokIni` es una negación (y la cita no la trae)? */
function precedidaPorNegacion(pag: PaginaIndexada, tokIni: number): boolean {
  if (tokIni <= 0) return false;
  const previa = pag.tokens[tokIni - 1].norm;
  return NEGACIONES.has(previa) && previa !== "salvo" && previa !== "excepto";
}

/**
 * Coincidencia exacta "sin espacios": el fragmento normalizado, pegado, está
 * en la página pegada, y empieza y termina en límite de palabra. Absorbe
 * diferencias de espacios, guiones, saltos de línea y puntuación. Las cifras
 * deben coincidir como palabras ("3,5" no es "35").
 */
function buscarExacta(
  palabras: string[],
  pag: PaginaIndexada,
): { tokIni: number; tokFin: number; negada: boolean } | null {
  const aguja = palabras.join("");
  if (!aguja) return null;
  const digitosAguja = palabras.filter(tieneDigito).join("|");
  let negada: { tokIni: number; tokFin: number; negada: boolean } | null = null;
  let desde = 0;
  while (desde <= pag.plano.length - aguja.length) {
    const idx = pag.plano.indexOf(aguja, desde);
    if (idx < 0) break;
    const fin = idx + aguja.length;
    desde = idx + 1;
    const tokIni = tokenEn(pag.inicios, idx);
    const tokFin = tokenEn(pag.inicios, fin - 1);
    const iniciaEnLimite = pag.inicios[tokIni] === idx;
    const finEnLimite =
      pag.inicios[tokFin] + pag.tokens[tokFin].norm.length === fin;
    if (!iniciaEnLimite || !finEnLimite) continue;
    const digitosPagina = pag.tokens
      .slice(tokIni, tokFin + 1)
      .map((t) => t.norm)
      .filter(tieneDigito)
      .join("|");
    if (digitosPagina !== digitosAguja) continue;
    if (precedidaPorNegacion(pag, tokIni)) {
      negada ??= { tokIni, tokFin, negada: true };
      continue;
    }
    return { tokIni, tokFin, negada: false };
  }
  return negada;
}

function esCritico(palabra: string): boolean {
  return /\d/.test(palabra) || NEGACIONES.has(palabra);
}

/**
 * Cuántas palabras de diferencia se toleran según el largo del fragmento.
 */
export function toleranciaPalabras(nPalabras: number): number {
  if (nPalabras >= 15) return 2;
  if (nPalabras >= 8) return 1;
  return 0;
}

/**
 * Coincidencia aproximada: distancia de edición por PALABRA (Sellers) entre el
 * fragmento y la mejor subsecuencia contigua de la página. Sustituir, quitar o
 * añadir una palabra cuesta 1, salvo palabras críticas (cifras, negaciones),
 * que no se pueden editar.
 */
function buscarAproximada(
  aguja: string[],
  pag: PaginaIndexada,
  maxDif: number,
): { tokIni: number; tokFin: number; dif: number; negada: boolean } | null {
  const m = aguja.length;
  const n = pag.tokens.length;
  if (maxDif <= 0 || m === 0 || n === 0) return null;

  const costoDel = aguja.map((w) => (esCritico(w) ? INF : 1));
  const hay = pag.tokens.map((t) => t.norm);
  const costoIns = hay.map((w) => (esCritico(w) ? INF : 1));

  // D[i][j]: costo mínimo de alinear aguja[0..i) con una subsecuencia de la
  // página que TERMINA en j. S[i][j]: dónde empezó esa subsecuencia.
  let dPrev = new Array<number>(n + 1).fill(0);
  let sPrev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const d = new Array<number>(n + 1);
    const s = new Array<number>(n + 1);
    d[0] = dPrev[0] + costoDel[i - 1];
    s[0] = 0;
    for (let j = 1; j <= n; j++) {
      const sustituir =
        aguja[i - 1] === hay[j - 1]
          ? 0
          : esCritico(aguja[i - 1]) || esCritico(hay[j - 1])
            ? INF
            : 1;
      let mejor = dPrev[j - 1] + sustituir;
      let ini = sPrev[j - 1];
      const borrar = dPrev[j] + costoDel[i - 1];
      if (borrar < mejor) {
        mejor = borrar;
        ini = sPrev[j];
      }
      const insertar = d[j - 1] + costoIns[j - 1];
      if (insertar < mejor) {
        mejor = insertar;
        ini = s[j - 1];
      }
      d[j] = mejor;
      s[j] = ini;
    }
    dPrev = d;
    sPrev = s;
  }

  let mejorJ = -1;
  let mejorD = INF;
  for (let j = 1; j <= n; j++) {
    if (dPrev[j] < mejorD) {
      mejorD = dPrev[j];
      mejorJ = j;
    }
  }
  if (mejorJ < 0 || mejorD > maxDif) return null;
  const tokIni = Math.min(sPrev[mejorJ], mejorJ - 1);
  return {
    tokIni,
    tokFin: mejorJ - 1,
    dif: mejorD,
    negada: precedidaPorNegacion(pag, tokIni),
  };
}

/** Busca un fragmento (ya sin elipsis) en una página; exacta primero. */
function buscarFragmento(
  fragmento: string,
  pag: PaginaIndexada,
  siguiente?: PaginaIndexada,
): Coincidencia | null {
  const palabras = tokenizar(fragmento).map((t) => t.norm);

  const ex = buscarExacta(palabras, pag);
  if (ex) {
    return {
      tipo: "exacta",
      diferencias: 0,
      negacionOmitida: ex.negada,
      extracto: extractoDe(
        pag.texto,
        pag.tokens[ex.tokIni].inicio,
        pag.tokens[ex.tokFin].fin,
      ),
    };
  }

  const aprox = buscarAproximada(palabras, pag, toleranciaPalabras(palabras.length));
  if (aprox) {
    return {
      tipo: "aproximada",
      diferencias: aprox.dif,
      negacionOmitida: aprox.negada,
      extracto: extractoDe(
        pag.texto,
        pag.tokens[aprox.tokIni].inicio,
        pag.tokens[aprox.tokFin].fin,
      ),
    };
  }

  // Cita exacta que cruza el salto de página p → p+1.
  if (siguiente && pag.tokens.length > 0 && siguiente.tokens.length > 0) {
    const planoJunto = pag.plano + siguiente.plano;
    const iniciosJuntos = [
      ...pag.inicios,
      ...siguiente.inicios.map((x) => x + pag.plano.length),
    ];
    const junto: PaginaIndexada = {
      pagina: pag.pagina,
      texto: "",
      tokens: [...pag.tokens, ...siguiente.tokens],
      plano: planoJunto,
      inicios: iniciosJuntos,
    };
    const cruce = buscarExacta(palabras, junto);
    if (cruce && cruce.tokIni < pag.tokens.length && cruce.tokFin >= pag.tokens.length) {
      const nPrimera = pag.tokens.length;
      const parte1 = extractoDe(
        pag.texto,
        pag.tokens[cruce.tokIni].inicio,
        pag.tokens[nPrimera - 1].fin,
      );
      const parte2 = extractoDe(
        siguiente.texto,
        siguiente.tokens[0].inicio,
        siguiente.tokens[cruce.tokFin - nPrimera].fin,
      );
      return {
        tipo: "exacta",
        diferencias: 0,
        extracto: `${parte1} ⟶ (pág. ${siguiente.pagina}) ${parte2}`,
      };
    }
  }
  return null;
}

// ── API pública ───────────────────────────────────────────────────────────────

function dividirFragmentos(cita: string): string[] {
  return cita
    .split(RE_ELIPSIS)
    .map((f) => f.trim())
    .filter(Boolean);
}

/**
 * Verificador con caché de páginas ya tokenizadas. Úsalo vía `verificarCita` /
 * `verificarCitas`; se expone para quien verifique miles de citas contra los
 * mismos documentos.
 */
export function crearVerificador(documentos: DocumentosPorId) {
  const obtener = (id: string): readonly PaginaTexto[] | undefined =>
    documentos instanceof Map
      ? documentos.get(id)
      : Object.prototype.hasOwnProperty.call(documentos, id)
        ? documentos[id]
        : undefined;
  const cache = new Map<string, Map<number, PaginaIndexada>>();

  function pagina(id: string, paginas: readonly PaginaTexto[], n: number) {
    let porDoc = cache.get(id);
    if (!porDoc) {
      porDoc = new Map();
      cache.set(id, porDoc);
    }
    let idx = porDoc.get(n);
    if (!idx) {
      const crudo = paginas.find((p) => p.pagina === n);
      if (!crudo) return undefined;
      idx = indexarPagina(crudo);
      porDoc.set(n, idx);
    }
    return idx;
  }

  function buscarEnPaginas(
    id: string,
    paginas: readonly PaginaTexto[],
    fragmento: string,
    omitir: number,
  ): number | undefined {
    for (const p of paginas) {
      if (p.pagina === omitir) continue;
      const idx = pagina(id, paginas, p.pagina);
      if (idx && buscarFragmento(fragmento, idx)) return p.pagina;
    }
    return undefined;
  }

  return {
    verificar(cita: Cita): ResultadoVerificacion {
      const texto = typeof cita.cita === "string" ? cita.cita : "";
      const fragmentos = dividirFragmentos(texto);
      if (fragmentos.length === 0) return { verificada: false, motivo: "vacia" };

      const conteos = fragmentos.map(contarPalabras);
      const total = conteos.reduce((a, b) => a + b, 0);
      if (total === 0) return { verificada: false, motivo: "vacia" };
      const hayElipsis = fragmentos.length > 1 || RE_ELIPSIS.test(texto.trim());
      if (
        total < MIN_PALABRAS_CITA ||
        (hayElipsis && conteos.some((c) => c < MIN_PALABRAS_FRAGMENTO))
      ) {
        return { verificada: false, motivo: "trivial" };
      }

      const paginas = obtener(cita.documentoId);
      if (!paginas) return { verificada: false, motivo: "documento_inexistente" };
      if (!Number.isInteger(cita.pagina)) {
        return { verificada: false, motivo: "pagina_inexistente" };
      }
      const pag = pagina(cita.documentoId, paginas, cita.pagina);
      if (!pag) return { verificada: false, motivo: "pagina_inexistente" };
      const sig = pagina(cita.documentoId, paginas, cita.pagina + 1);

      const halladas: Coincidencia[] = [];
      for (const f of fragmentos) {
        const c = buscarFragmento(f, pag, sig);
        if (!c) {
          const otra = buscarEnPaginas(cita.documentoId, paginas, f, cita.pagina);
          return otra !== undefined
            ? { verificada: false, motivo: "otra_pagina", paginaEncontrada: otra }
            : { verificada: false, motivo: "no_aparece" };
        }
        if (c.negacionOmitida) {
          return { verificada: false, motivo: "negacion_omitida", extracto: c.extracto };
        }
        halladas.push(c);
      }
      const diferencias = halladas.reduce((a, c) => a + c.diferencias, 0);
      return {
        verificada: true,
        coincidencia: diferencias === 0 ? "exacta" : "aproximada",
        diferencias,
        extracto: halladas.map((c) => c.extracto).join(" … "),
      };
    },
  };
}

/**
 * Verifica UNA cita contra las páginas de SU documento (`cita.documentoId` se
 * ignora aquí: lo que se pasa en `paginas` es el documento).
 */
export function verificarCita(
  cita: Cita,
  paginas: readonly PaginaTexto[],
): ResultadoVerificacion {
  return crearVerificador({ [cita.documentoId]: paginas }).verificar(cita);
}

/**
 * Verifica varias citas contra varios documentos. Devuelve cada item con los
 * campos de `ResultadoVerificacion` añadidos (no muta la entrada). Una cita
 * que cita un `documentoId` que no se entregó queda `documento_inexistente`.
 */
export function verificarCitas<T extends Cita>(
  items: readonly T[],
  documentos: DocumentosPorId,
): Array<T & ResultadoVerificacion> {
  const verificador = crearVerificador(documentos);
  return items.map((it) => ({ ...it, ...verificador.verificar(it) }));
}

/** Resumen para la UI y para decidir si un borrador puede pasar a `revisado`. */
export function resumirVerificacion(items: ReadonlyArray<{ verificada: boolean }>): {
  total: number;
  verificadas: number;
  noVerificadas: number;
  todasVerificadas: boolean;
} {
  const verificadas = items.filter((i) => i.verificada).length;
  return {
    total: items.length,
    verificadas,
    noVerificadas: items.length - verificadas,
    todasVerificadas: items.length > 0 && verificadas === items.length,
  };
}
