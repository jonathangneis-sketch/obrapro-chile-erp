/**
 * ObraPro Chile — Armado del contexto que ve el modelo (puro).
 *
 * De todas las páginas de la obra se eligen las más relevantes (BM25 + términos
 * de la expansión) y se empaquetan dentro de un presupuesto de caracteres:
 *   1. primero la mejor página de CADA documento que coincide (para que una
 *      pregunta del tipo «qué pide cada especificación» no se llene con un
 *      solo archivo);
 *   2. luego el resto por relevancia, mientras quepa;
 *   3. una página nunca se corta a la mitad (así sus citas siguen siendo
 *      verificables), salvo que ninguna quepa entera.
 * El resultado queda ordenado por documento y página (lectura natural).
 */

import { armarContextoConPaginas } from "@/lib/ai/asistentes/documentos";
import { seleccionarPaginas } from "@/lib/ai/asistentes/recuperacion";
import type { PaginaConDocumento } from "./tipos";

/** Caracteres que ocupan los marcadores por página / por documento (conservador). */
const SOBRECOSTO_PAGINA = 40;
const SOBRECOSTO_DOCUMENTO = 250;

export interface PaginaElegida extends PaginaConDocumento {
  score: number;
}

export interface OpcionesSeleccionExpediente {
  presupuestoChars: number;
  terminosExtra?: readonly string[];
  /** Tope de páginas en el contexto (defecto 40). */
  maxPaginas?: number;
}

export interface BloqueContexto {
  documentoId: string;
  documento: string;
  /** Texto con `[[DOCUMENTO …]]` y `[[PÁGINA n]]`, listo para `envolverDocumento`. */
  texto: string;
  paginas: number[];
}

export interface ContextoExpediente {
  bloques: BloqueContexto[];
  /** Páginas que quedaron en el contexto (con el texto exacto que vio el modelo). */
  paginas: PaginaElegida[];
  /** Caracteres totales de los bloques. */
  chars: number;
  /** Páginas con coincidencia que no cupieron en el presupuesto. */
  omitidasPorPresupuesto: number;
}

function ordenDocumentos(paginas: readonly PaginaConDocumento[]): Map<string, number> {
  const orden = new Map<string, number>();
  for (const p of paginas) if (!orden.has(p.documentoId)) orden.set(p.documentoId, orden.size);
  return orden;
}

/**
 * Elige y empaqueta páginas para `consulta`. Si ninguna página coincide
 * léxicamente devuelve un contexto vacío: el servicio responde «no encontré
 * esto en el expediente» sin gastar una llamada al modelo.
 */
export function seleccionarContexto(
  consulta: string,
  paginas: readonly PaginaConDocumento[],
  opciones: OpcionesSeleccionExpediente,
): ContextoExpediente {
  const vacio: ContextoExpediente = { bloques: [], paginas: [], chars: 0, omitidasPorPresupuesto: 0 };
  if (paginas.length === 0 || opciones.presupuestoChars <= 0) return vacio;

  const ranking = seleccionarPaginas(consulta, paginas, Number.POSITIVE_INFINITY, {
    terminosExtra: opciones.terminosExtra,
    orden: "relevancia",
  });
  if (ranking.length === 0) return vacio;

  const maxPaginas = opciones.maxPaginas ?? 40;
  const elegidas: PaginaElegida[] = [];
  const usadas = new Set<PaginaElegida>();
  const docsIncluidos = new Set<string>();
  let usados = 0;

  const costo = (p: PaginaElegida) =>
    p.texto.length + SOBRECOSTO_PAGINA + (docsIncluidos.has(p.documentoId) ? 0 : SOBRECOSTO_DOCUMENTO);
  const intentar = (p: PaginaElegida): boolean => {
    if (elegidas.length >= maxPaginas) return false;
    const c = costo(p);
    if (usados + c > opciones.presupuestoChars) return false;
    elegidas.push(p);
    usadas.add(p);
    docsIncluidos.add(p.documentoId);
    usados += c;
    return true;
  };

  // 1) la mejor página de cada documento
  const vistos = new Set<string>();
  for (const p of ranking) {
    if (vistos.has(p.documentoId)) continue;
    vistos.add(p.documentoId);
    intentar(p);
  }
  // 2) el resto por relevancia
  for (const p of ranking) if (!usadas.has(p)) intentar(p);

  // Ninguna cupo entera: la mejor, truncada (mejor eso que nada).
  if (elegidas.length === 0) {
    const mejor = ranking[0];
    const margen = SOBRECOSTO_PAGINA + SOBRECOSTO_DOCUMENTO;
    const disponible = Math.max(200, opciones.presupuestoChars - margen);
    elegidas.push({ ...mejor, texto: mejor.texto.slice(0, disponible) });
  }

  const orden = ordenDocumentos(paginas);
  elegidas.sort(
    (a, b) => (orden.get(a.documentoId) ?? 0) - (orden.get(b.documentoId) ?? 0) || a.pagina - b.pagina,
  );

  let ctx = armarBloques(elegidas);
  // Si el recuento real superó el presupuesto (marcadores más largos de lo
  // estimado), se sueltan las menos relevantes hasta que quepa.
  while (ctx.chars > opciones.presupuestoChars && ctx.paginas.length > 1) {
    const peor = ctx.paginas.reduce((m, p) => (p.score < m.score ? p : m));
    ctx = armarBloques(ctx.paginas.filter((p) => p !== peor));
  }
  return { ...ctx, omitidasPorPresupuesto: Math.max(0, ranking.length - ctx.paginas.length) };
}

/** Bloques `[[DOCUMENTO]]`/`[[PÁGINA]]` por documento a partir de páginas ya elegidas. */
export function armarBloques(
  paginas: readonly PaginaElegida[],
): Omit<ContextoExpediente, "omitidasPorPresupuesto"> {
  const porDoc = new Map<string, PaginaElegida[]>();
  for (const p of paginas) {
    const g = porDoc.get(p.documentoId) ?? [];
    g.push(p);
    porDoc.set(p.documentoId, g);
  }
  const bloques: BloqueContexto[] = [];
  for (const [documentoId, pags] of porDoc) {
    const documento = pags[0].documento;
    bloques.push({
      documentoId,
      documento,
      texto: armarContextoConPaginas(
        pags.map((p) => ({ pagina: p.pagina, texto: p.texto })),
        { documentoId, documento },
      ),
      paginas: pags.map((p) => p.pagina),
    });
  }
  return {
    bloques,
    paginas: [...paginas],
    chars: bloques.reduce((a, b) => a + b.texto.length, 0),
  };
}

/**
 * Todas las páginas con texto de los documentos, en orden, SI caben en el
 * presupuesto; `null` si no (el usuario debe acotar con un tema). Se usa al
 * comparar dos documentos completos.
 */
export function contextoCompleto(
  paginas: readonly PaginaConDocumento[],
  presupuestoChars: number,
): ContextoExpediente | null {
  const conTexto: PaginaElegida[] = paginas
    .filter((p) => p.texto.trim().length > 0)
    .map((p) => ({ ...p, score: 0 }));
  if (conTexto.length === 0) return null;
  const orden = ordenDocumentos(paginas);
  conTexto.sort(
    (a, b) => (orden.get(a.documentoId) ?? 0) - (orden.get(b.documentoId) ?? 0) || a.pagina - b.pagina,
  );
  const ctx = armarBloques(conTexto);
  if (ctx.chars > presupuestoChars) return null;
  return { ...ctx, omitidasPorPresupuesto: 0 };
}

/** Une contextos de documentos distintos (p. ej. A y B de una comparación). */
export function unirContextos(...ctxs: ContextoExpediente[]): ContextoExpediente {
  const paginas = ctxs.flatMap((c) => c.paginas);
  const armado = armarBloques(paginas);
  return {
    ...armado,
    omitidasPorPresupuesto: ctxs.reduce((a, c) => a + c.omitidasPorPresupuesto, 0),
  };
}
