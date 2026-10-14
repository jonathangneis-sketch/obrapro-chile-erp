/**
 * ObraPro Chile — Servicio del Revisor de contratos (SOLO SERVIDOR).
 *
 * Orquesta: ingestión de documentos (PDF / texto → páginas), revisión con IA
 * (salida estructurada), verificación de TODAS las citas contra el texto real,
 * cálculo determinista del impacto de penalidades, detección de conflictos y
 * edición humana. La persistencia pasa por `RepositorioContratos` (inyectable).
 *
 * Principios (SPEC-ASISTENTES): el modelo extrae y clasifica, el código
 * calcula y verifica; el texto de los documentos es dato no confiable; nada
 * se oculta ni se promueve (cita no verificada = "No verificada"); los
 * resultados son borradores hasta que una persona los revisa.
 */

import { createHash, randomUUID } from "node:crypto";
import {
  armarContextoConPaginas,
  armarMensajeUsuario,
  construirSistema,
  crearVerificador,
  detectarEscaneado,
  ErrorAsistente,
  esquemaGeminiDesdeZod,
  extraerPaginasPdf,
  generarJSON,
  hashContenido,
  normalizarTexto,
  seleccionarPaginas,
  terminos,
  transicionValida,
  type Cita,
  type EstadoAsistente,
  type MetadatosTrazabilidad,
  type PaginaTexto,
} from "@/lib/ai/asistentes";
import {
  ETIQUETA_ROL,
  MAX_BYTES_ARCHIVO,
  MAX_CHARS_ANALISIS,
  MAX_CHARS_PAGINA,
  MAX_CHARS_TEXTO_PEGADO,
  MAX_DOCUMENTOS,
  MAX_PAGINAS_TOTALES,
  ROLES_DOCUMENTO,
  VERSION_PROMPT,
  type RolDocumento,
} from "@/lib/domain/asistentes/contratos/constantes";
import { aplicarCambiosRiesgo, type CambiosRiesgo } from "@/lib/domain/asistentes/contratos/edicion";
import { ensamblarAnalisis, sinUndefined } from "@/lib/domain/asistentes/contratos/ensamblar";
import { SalidaModeloSchema } from "@/lib/domain/asistentes/contratos/esquema";
import { buscarIntentosInyeccion } from "@/lib/domain/asistentes/contratos/inyeccion";
import { paginarTexto } from "@/lib/domain/asistentes/contratos/paginacion";
import type {
  AnalisisContrato,
  Cobertura,
  DocumentoRevision,
  NoEncontradoContrato,
  RevisionContrato,
  ResumenRevision,
  ValoresUnidad,
} from "@/lib/domain/asistentes/contratos/tipos";
import { contarNoVerificadasVigentes } from "@/lib/domain/asistentes/contratos/verificacion";
import {
  repositorioContratos,
  type RepositorioContratos,
} from "@/lib/repositories/asistentes/contratosRepository";
import {
  CONSULTA_RELEVANCIA,
  CONSULTA_REVISION,
  INSTRUCCIONES_REVISOR,
} from "./revisorContratosPrompt";

// ── Dependencias inyectables ──────────────────────────────────────────────────

export interface DepsContratos {
  repo?: RepositorioContratos;
  generar?: typeof generarJSON;
  ahora?: () => Date;
  /** UF/UTM del día para equivalentes en CLP (referenciales). `null` si no hay dato. */
  valoresUnidad?: (ahora: Date) => Promise<ValoresUnidad | null>;
  /** Devuelve la consulta de cuota cuando el análisis no llamó al modelo (caché, error previo). */
  reembolsarCuota?: () => Promise<void>;
}

const repo = (d: DepsContratos) => d.repo ?? repositorioContratos();
const ahora = (d: DepsContratos) => (d.ahora ?? (() => new Date()))();

/** Límite de un análisis "en curso" antes de considerarlo huérfano. */
const BLOQUEO_ANALISIS_MS = 6 * 60_000;

// ── Utilidades ────────────────────────────────────────────────────────────────

/** Huella de los documentos que entran al análisis. Si cambia, el análisis quedó desactualizado. */
export function huellaEntradas(documentos: ReadonlyArray<DocumentoRevision>): string {
  const lineas = documentos
    .filter((d) => !d.excluido)
    .map((d) => `${d.id}|${d.rol}|${d.nombre}|${d.hash}`)
    .sort();
  return createHash("sha256").update(lineas.join("\n"), "utf8").digest("hex");
}

export interface VistaRevision extends RevisionContrato {
  /** El análisis guardado corresponde a otro conjunto de documentos. */
  desactualizada: boolean;
}

export function aVista(rev: RevisionContrato): VistaRevision {
  const desactualizada = rev.analizada && rev.hashEntradas !== huellaEntradas(rev.documentos);
  return { ...rev, desactualizada };
}

function nombreSeguro(nombre: string): string {
  return nombre
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/** Nombre apto para ir DENTRO del prompt: sin caracteres que sirvan para inyectar. */
function nombreParaPrompt(nombre: string): string {
  return nombreSeguro(nombre).replace(/[^\p{L}\p{N} _.\-()]/gu, "").slice(0, 80) || "documento";
}

function exigirRevision(rev: RevisionContrato | null): RevisionContrato {
  if (!rev) throw new ErrorAsistente("proyecto_no_encontrado", "Revisión no encontrada.");
  return rev;
}

function exigirEditable(rev: RevisionContrato): void {
  if (rev.estado === "emitido") {
    throw new ErrorAsistente("solicitud_invalida", "La revisión ya fue emitida y no admite cambios.");
  }
}

// ── Revisiones ────────────────────────────────────────────────────────────────

export async function crearRevision(
  deps: DepsContratos,
  p: { proyectoId: string; titulo: string; uid: string },
): Promise<RevisionContrato> {
  const ts = ahora(deps).toISOString();
  const titulo = p.titulo.replace(/\s+/g, " ").trim();
  if (!titulo) throw new ErrorAsistente("solicitud_invalida", "Escribe un nombre para la revisión.");
  const rev: RevisionContrato = {
    id: `rev_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
    proyectoId: p.proyectoId,
    titulo: titulo.slice(0, 160),
    estado: "borrador",
    documentos: [],
    analizada: false,
    creadoPor: p.uid,
    creadoEn: ts,
    actualizadoEn: ts,
  };
  await repo(deps).crear(p.proyectoId, rev);
  return rev;
}

export async function listarRevisiones(deps: DepsContratos, proyectoId: string): Promise<ResumenRevision[]> {
  return repo(deps).listar(proyectoId);
}

export async function obtenerRevision(deps: DepsContratos, proyectoId: string, revisionId: string): Promise<VistaRevision> {
  return aVista(exigirRevision(await repo(deps).obtener(proyectoId, revisionId)));
}

export async function eliminarRevision(deps: DepsContratos, proyectoId: string, revisionId: string): Promise<void> {
  exigirRevision(await repo(deps).obtener(proyectoId, revisionId));
  await repo(deps).eliminar(proyectoId, revisionId);
}

// ── Documentos ────────────────────────────────────────────────────────────────

const PATRON_PDF = /%PDF-/;

function decodificarTexto(bytes: Uint8Array): string {
  let texto = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const malos = (texto.match(/�/g) ?? []).length;
  if (malos > 0 && malos / Math.max(texto.length, 1) > 0.002) {
    // No era UTF-8 (típico de archivos de Windows): se reintenta como Windows-1252.
    texto = new TextDecoder("windows-1252").decode(bytes);
  }
  return texto.replace(/^﻿/, "");
}

export interface EntradaDocumento {
  nombre: string;
  rol: RolDocumento;
  /** Archivo (PDF o texto). */
  bytes?: Uint8Array;
  tipoMime?: string;
  /** Texto pegado a mano (alternativa a `bytes`). */
  texto?: string;
}

interface DocumentoPreparado {
  meta: Omit<DocumentoRevision, "id" | "subidoPor" | "subidoEn">;
  paginas: PaginaTexto[];
}

/** PDF / texto → páginas + metadatos. No toca Firestore. */
export async function prepararDocumento(e: EntradaDocumento): Promise<DocumentoPreparado> {
  if (!ROLES_DOCUMENTO.includes(e.rol)) {
    throw new ErrorAsistente("solicitud_invalida", "Indica el rol del documento (bases, TDR, contrato, expediente, adenda o consultas).");
  }
  const nombre = nombreSeguro(e.nombre) || "documento";

  // ── Texto pegado ──────────────────────────────────────────────────────────
  if (e.bytes === undefined) {
    const texto = (e.texto ?? "").replace(/\u0000/g, "");
    if (texto.trim().length < 40) {
      throw new ErrorAsistente("solicitud_invalida", "El texto es muy corto para revisarlo (mínimo 40 caracteres).");
    }
    if (texto.length > MAX_CHARS_TEXTO_PEGADO) {
      throw new ErrorAsistente(
        "entrada_muy_grande",
        `El texto supera el máximo de ${MAX_CHARS_TEXTO_PEGADO.toLocaleString("es-CL")} caracteres. Divídelo en dos documentos.`,
      );
    }
    return armarDesdeTexto(nombre, e.rol, texto);
  }

  // ── Archivo ───────────────────────────────────────────────────────────────
  const bytes = e.bytes;
  if (bytes.byteLength === 0) {
    throw new ErrorAsistente("documento_ilegible", `«${nombre}» está vacío.`);
  }
  if (bytes.byteLength > MAX_BYTES_ARCHIVO) {
    const mb = (MAX_BYTES_ARCHIVO / 1024 / 1024).toFixed(0);
    throw new ErrorAsistente(
      "entrada_muy_grande",
      `«${nombre}» pesa ${(bytes.byteLength / 1024 / 1024).toFixed(1)} MB y el máximo por archivo es ${mb} MB. Comprime el PDF o súbelo en partes.`,
    );
  }
  const mime = (e.tipoMime ?? "").toLowerCase();
  const esPdf = mime === "application/pdf" || /\.pdf$/i.test(nombre);
  const esTexto = mime.startsWith("text/") || /\.(txt|text|md)$/i.test(nombre);

  if (esPdf) {
    if (!PATRON_PDF.test(new TextDecoder("latin1").decode(bytes.subarray(0, 1024)))) {
      throw new ErrorAsistente("documento_ilegible", `«${nombre}» no parece un PDF válido.`);
    }
    // `extraerPaginasPdf` copia a Uint8Array: pdf-parse con Buffer falla en frío.
    const paginas = await extraerPaginasPdf(bytes);
    const escaneo = detectarEscaneado(paginas);
    const conTexto = paginas.filter((p) => p.texto.trim().length > 0);
    if (conTexto.some((p) => p.texto.length > MAX_CHARS_PAGINA)) {
      throw new ErrorAsistente("documento_ilegible", `«${nombre}» tiene páginas con texto excesivo y no se puede revisar.`);
    }
    const hash = hashContenido(bytes);
    if (escaneo.escaneado) {
      return {
        meta: {
          nombre,
          rol: e.rol,
          origen: "pdf",
          hash,
          paginas: paginas.length,
          paginasConTexto: escaneo.paginasConTexto,
          escaneado: true,
          paginasSinTexto: escaneo.paginasSinTexto,
          excluido: true,
          motivoExclusion:
            "Sin texto extraíble (PDF escaneado): requiere OCR. No se analizó y queda fuera de la revisión; sube una versión con texto seleccionable.",
          caracteres: 0,
        },
        paginas: [],
      };
    }
    return {
      meta: {
        nombre,
        rol: e.rol,
        origen: "pdf",
        hash,
        paginas: paginas.length,
        paginasConTexto: escaneo.paginasConTexto,
        escaneado: false,
        paginasSinTexto: escaneo.paginasSinTexto,
        excluido: false,
        caracteres: conTexto.reduce((a, p) => a + p.texto.length, 0),
      },
      paginas: conTexto,
    };
  }

  if (esTexto) {
    const texto = decodificarTexto(bytes);
    if (texto.trim().length < 40) {
      throw new ErrorAsistente("solicitud_invalida", `«${nombre}» tiene muy poco texto para revisarlo.`);
    }
    return armarDesdeTexto(nombre, e.rol, texto);
  }

  throw new ErrorAsistente("solicitud_invalida", `«${nombre}»: formato no admitido. Sube un PDF o un archivo de texto (.txt).`);
}

function armarDesdeTexto(nombre: string, rol: RolDocumento, texto: string): DocumentoPreparado {
  const paginas = paginarTexto(texto).filter((p) => p.texto.trim().length > 0);
  return {
    meta: {
      nombre,
      rol,
      origen: "texto",
      hash: hashContenido(texto),
      paginas: paginas.length,
      paginasConTexto: paginas.length,
      escaneado: false,
      paginasSinTexto: [],
      excluido: false,
      caracteres: paginas.reduce((a, p) => a + p.texto.length, 0),
    },
    paginas,
  };
}

/**
 * Sube un documento a la revisión: extrae, valida límites y duplicados dentro
 * de una transacción y guarda las páginas. Si el PDF es escaneado queda
 * registrado como EXCLUIDO (la persona lo ve y entiende por qué).
 */
export async function agregarDocumento(
  deps: DepsContratos,
  p: { proyectoId: string; revisionId: string; uid: string; entrada: EntradaDocumento },
): Promise<{ documento: DocumentoRevision; revision: VistaRevision }> {
  const previa = exigirRevision(await repo(deps).obtener(p.proyectoId, p.revisionId));
  exigirEditable(previa);

  const preparado = await prepararDocumento(p.entrada);
  const ts = ahora(deps).toISOString();

  let nuevo!: DocumentoRevision;
  const actualizada = await repo(deps).modificar(p.proyectoId, p.revisionId, (actual) => {
    exigirEditable(actual);
    if (actual.documentos.length >= MAX_DOCUMENTOS) {
      throw new ErrorAsistente("entrada_muy_grande", `Máximo ${MAX_DOCUMENTOS} documentos por revisión.`);
    }
    const repetido = actual.documentos.find((d) => d.hash === preparado.meta.hash);
    if (repetido) {
      throw new ErrorAsistente("solicitud_invalida", `Este contenido ya está cargado en la revisión como «${repetido.nombre}».`);
    }
    const paginasActuales = actual.documentos.filter((d) => !d.excluido).reduce((a, d) => a + d.paginas, 0);
    if (!preparado.meta.excluido && paginasActuales + preparado.meta.paginas > MAX_PAGINAS_TOTALES) {
      throw new ErrorAsistente(
        "entrada_muy_grande",
        `La revisión admite hasta ${MAX_PAGINAS_TOTALES} páginas en total (hay ${paginasActuales}; este documento tiene ${preparado.meta.paginas}).`,
      );
    }
    const siguiente = actual.documentos.reduce((m, d) => Math.max(m, Number(d.id.replace(/\D/g, "")) || 0), 0) + 1;
    nuevo = { ...preparado.meta, id: `d${siguiente}`, subidoPor: p.uid, subidoEn: ts };
    const documentos = [...actual.documentos, nuevo];
    // Cambió el conjunto de documentos: lo ya revisado vuelve a borrador.
    const estado: EstadoAsistente = actual.analizada && actual.estado === "revisado" ? "borrador" : actual.estado;
    return { cambios: { documentos, actualizadoEn: ts, estado }, resultado: documentos };
  });

  try {
    if (preparado.paginas.length > 0) {
      await repo(deps).guardarPaginas(p.proyectoId, p.revisionId, nuevo.id, preparado.paginas);
    }
  } catch (err) {
    // No dejar un documento "fantasma" sin páginas.
    await quitarDeLista(deps, p.proyectoId, p.revisionId, nuevo.id).catch(() => undefined);
    throw err;
  }

  return { documento: nuevo, revision: aVista({ ...previa, documentos: actualizada, actualizadoEn: ts }) };
}

async function quitarDeLista(deps: DepsContratos, proyectoId: string, revisionId: string, documentoId: string) {
  return repo(deps).modificar(proyectoId, revisionId, (actual) => ({
    cambios: { documentos: actual.documentos.filter((d) => d.id !== documentoId), actualizadoEn: ahora(deps).toISOString() },
    resultado: undefined,
  }));
}

export async function quitarDocumento(
  deps: DepsContratos,
  p: { proyectoId: string; revisionId: string; documentoId: string },
): Promise<VistaRevision> {
  const previa = exigirRevision(await repo(deps).obtener(p.proyectoId, p.revisionId));
  exigirEditable(previa);
  if (!previa.documentos.some((d) => d.id === p.documentoId)) {
    throw new ErrorAsistente("proyecto_no_encontrado", "Documento no encontrado en la revisión.");
  }
  await quitarDeLista(deps, p.proyectoId, p.revisionId, p.documentoId);
  await repo(deps).eliminarPaginas(p.proyectoId, p.revisionId, p.documentoId);
  return obtenerRevision(deps, p.proyectoId, p.revisionId);
}

export async function obtenerPagina(
  deps: DepsContratos,
  p: { proyectoId: string; revisionId: string; documentoId: string; pagina: number },
): Promise<{ documentoId: string; documento: string; pagina: number; totalPaginas: number; texto: string; origen: "pdf" | "texto" }> {
  const rev = exigirRevision(await repo(deps).obtener(p.proyectoId, p.revisionId));
  const doc = rev.documentos.find((d) => d.id === p.documentoId);
  if (!doc) throw new ErrorAsistente("proyecto_no_encontrado", "Documento no encontrado en la revisión.");
  if (!Number.isInteger(p.pagina) || p.pagina < 1 || p.pagina > doc.paginas) {
    throw new ErrorAsistente("solicitud_invalida", `El documento tiene ${doc.paginas} página(s).`);
  }
  const texto = await repo(deps).leerPagina(p.proyectoId, p.revisionId, doc.id, p.pagina);
  return {
    documentoId: doc.id,
    documento: doc.nombre,
    pagina: p.pagina,
    totalPaginas: doc.paginas,
    texto: texto ?? "",
    origen: doc.origen,
  };
}

// ── Análisis ──────────────────────────────────────────────────────────────────

/** Elige las páginas que entran al modelo y declara cuáles quedaron fuera. */
export function planificarCobertura(
  documentos: ReadonlyArray<{ id: string; nombre: string; paginas: readonly PaginaTexto[] }>,
  maxChars: number = MAX_CHARS_ANALISIS,
): { seleccion: Map<string, PaginaTexto[]>; cobertura: Cobertura } {
  const todas = documentos.flatMap((d) =>
    d.paginas.map((p) => ({ documentoId: d.id, documento: d.nombre, pagina: p.pagina, texto: p.texto })),
  );
  const total = todas.reduce((a, p) => a + p.texto.length, 0);

  let elegidas = todas;
  let metodo: Cobertura["metodo"] = "completo";
  if (total > maxChars) {
    metodo = "seleccion_relevante";
    const sel = seleccionarPaginas(CONSULTA_RELEVANCIA, todas, maxChars, { orden: "entrada" });
    if (sel.length === 0) {
      throw new ErrorAsistente(
        "entrada_muy_grande",
        "Los documentos son demasiado extensos y ninguna página coincide con los temas de un contrato de obra. Sube solo las secciones relevantes.",
      );
    }
    elegidas = sel;
  }

  const seleccion = new Map<string, PaginaTexto[]>();
  for (const d of documentos) seleccion.set(d.id, []);
  for (const p of elegidas) seleccion.get(p.documentoId)?.push({ pagina: p.pagina, texto: p.texto });

  const usadas = new Set(elegidas.map((p) => `${p.documentoId}:${p.pagina}`));
  const paginasOmitidas =
    metodo === "completo"
      ? []
      : documentos
          .map((d) => ({
            documentoId: d.id,
            documento: d.nombre,
            paginas: d.paginas.filter((p) => !usadas.has(`${d.id}:${p.pagina}`)).map((p) => p.pagina),
          }))
          .filter((d) => d.paginas.length > 0);

  return {
    seleccion,
    cobertura: { metodo, paginasTotales: todas.length, paginasAnalizadas: elegidas.length, paginasOmitidas },
  };
}

/** Quita el contenido entre paréntesis y deja el núcleo del tema para buscar términos. */
function nucleoTema(tema: string): string {
  return tema.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

/** Índice para contrastar los «no encontrado» contra el texto real. */
export function crearBuscadorApariciones(
  documentos: ReadonlyArray<{ id: string; nombre: string; paginas: readonly PaginaTexto[] }>,
) {
  const indice = documentos.flatMap((d) =>
    d.paginas.map((p) => ({ documentoId: d.id, documento: d.nombre, pagina: p.pagina, raices: new Set(terminos(p.texto)) })),
  );
  return (tema: string): NoEncontradoContrato["posiblesApariciones"] => {
    const buscadas = [...new Set(terminos(nucleoTema(tema)))].filter((t) => t.length >= 4);
    if (buscadas.length === 0) return [];
    const minimo = Math.max(1, Math.ceil(buscadas.length * 0.75));
    return indice
      .map((p) => ({ p, aciertos: buscadas.filter((t) => p.raices.has(t)).length }))
      .filter((x) => x.aciertos >= minimo)
      .sort((a, b) => b.aciertos - a.aciertos || a.p.pagina - b.p.pagina)
      .slice(0, 3)
      .map((x) => ({ documentoId: x.p.documentoId, documento: x.p.documento, pagina: x.p.pagina }));
  };
}

/** Corrige un `documentoId` mal copiado por el modelo usando el nombre; si es ambiguo, no toca nada. */
export function crearResolvedorDocumento(documentos: ReadonlyArray<{ id: string; nombre: string }>) {
  const porId = new Map(documentos.map((d) => [d.id, d]));
  const porNombre = new Map<string, Array<{ id: string; nombre: string }>>();
  for (const d of documentos) {
    const k = normalizarTexto(d.nombre);
    porNombre.set(k, [...(porNombre.get(k) ?? []), d]);
  }
  return (c: Cita): Cita => {
    const id = c.documentoId.trim();
    let doc = porId.get(id) ?? porId.get(id.toLowerCase());
    if (!doc) {
      const candidatos = porNombre.get(normalizarTexto(c.documento)) ?? [];
      if (candidatos.length === 1) doc = candidatos[0];
    }
    if (!doc && documentos.length === 1) doc = documentos[0];
    return doc ? { ...c, documentoId: doc.id, documento: doc.nombre } : c;
  };
}

export async function valoresUnidadAdmin(fecha: Date): Promise<ValoresUnidad | null> {
  try {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    const db = adminDb();
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" });
    for (let atras = 0; atras < 7; atras++) {
      const dia = fmt.format(new Date(fecha.getTime() - atras * 86_400_000));
      const snap = await db.collection("indicadores_economicos_chile").doc(dia).get();
      if (snap.exists) {
        const d = snap.data() as { uf?: number; utm?: number; fuente?: string };
        return {
          UF: typeof d.uf === "number" && d.uf > 0 ? d.uf : null,
          UTM: typeof d.utm === "number" && d.utm > 0 ? d.utm : null,
          fecha: dia,
          fuente: d.fuente ?? null,
        };
      }
    }
  } catch {
    // Sin indicadores: los equivalentes en CLP simplemente no se muestran.
  }
  return null;
}

export interface ResultadoAnalisis {
  revision: VistaRevision;
  desdeCache: boolean;
}

export async function analizarRevision(
  deps: DepsContratos,
  p: { proyectoId: string; revisionId: string; uid: string; forzar?: boolean },
): Promise<ResultadoAnalisis> {
  const r = repo(deps);
  const reembolsar = async () => {
    await deps.reembolsarCuota?.();
  };

  let rev: RevisionContrato;
  try {
    rev = exigirRevision(await r.obtener(p.proyectoId, p.revisionId));
    exigirEditable(rev);
  } catch (err) {
    await reembolsar();
    throw err;
  }

  // ── Qué documentos entran ───────────────────────────────────────────────────
  const incluidos = rev.documentos.filter((d) => !d.excluido);
  const excluidos = rev.documentos.filter((d) => d.excluido);
  if (incluidos.length === 0) {
    await reembolsar();
    throw new ErrorAsistente(
      "documento_escaneado",
      rev.documentos.length === 0
        ? "Agrega al menos un documento para revisar."
        : "Ningún documento tiene texto extraíble (PDF escaneados: requieren OCR). Sube una versión con texto seleccionable.",
    );
  }

  const hashEntradas = huellaEntradas(rev.documentos);
  const cacheKey = hashContenido(hashEntradas, VERSION_PROMPT);

  // ── Caché: mismo contenido + misma versión de prompt = no se vuelve a pagar ──
  if (!p.forzar) {
    if (rev.analizada && rev.cacheKey === cacheKey) {
      await reembolsar();
      return { revision: aVista(rev), desdeCache: true };
    }
    const otra = await r.buscarPorCacheKey(p.proyectoId, cacheKey, p.revisionId);
    const base = otra ? await r.leerResultadoBase(p.proyectoId, otra) : null;
    if (base && base.cacheKey === cacheKey) {
      const ts = ahora(deps).toISOString();
      const trazabilidad: MetadatosTrazabilidad = { ...base.trazabilidad, creadoPor: p.uid, creadoEn: ts };
      await r.guardarResultadoBase(p.proyectoId, p.revisionId, { ...base, trazabilidad });
      await r.modificar(p.proyectoId, p.revisionId, () => ({
        cambios: camposAnalisis(base.analisis, { cacheKey, hashEntradas, trazabilidad, ts }),
        resultado: undefined,
      }));
      await reembolsar();
      return { revision: aVista(exigirRevision(await r.obtener(p.proyectoId, p.revisionId))), desdeCache: true };
    }
  }

  // ── Bloqueo anti doble clic ───────────────────────────────────────────────────
  const inicio = ahora(deps);
  try {
    await r.modificar(p.proyectoId, p.revisionId, (actual) => {
      const desde = actual.analizandoDesde ? Date.parse(actual.analizandoDesde) : 0;
      if (desde && inicio.getTime() - desde < BLOQUEO_ANALISIS_MS) {
        throw new ErrorAsistente("solicitud_invalida", "Ya hay un análisis en curso para esta revisión. Espera a que termine.");
      }
      return { cambios: { analizandoDesde: inicio.toISOString() }, resultado: undefined };
    });
  } catch (err) {
    await reembolsar();
    throw err;
  }
  const liberar = () =>
    r
      .modificar(p.proyectoId, p.revisionId, () => ({ cambios: { analizandoDesde: null }, resultado: undefined }))
      .catch(() => undefined);

  try {
    // ── Texto de las páginas ──────────────────────────────────────────────────────
    const documentos = await Promise.all(
      incluidos.map(async (d) => ({
        id: d.id,
        nombre: d.nombre,
        rol: d.rol,
        paginas: await r.leerPaginas(p.proyectoId, p.revisionId, d.id),
      })),
    );
    if (documentos.every((d) => d.paginas.length === 0)) {
      await reembolsar();
      throw new ErrorAsistente("documento_ilegible", "No se encontró el texto de los documentos. Vuelve a subirlos.");
    }

    let plan: ReturnType<typeof planificarCobertura>;
    try {
      plan = planificarCobertura(documentos);
    } catch (err) {
      await reembolsar();
      throw err;
    }

    const advertencias: string[] = [];
    for (const d of excluidos) {
      advertencias.push(`«${d.nombre}» no se analizó: ${d.motivoExclusion ?? "sin texto extraíble"}`);
    }
    for (const d of incluidos.filter((x) => x.paginasSinTexto.length > 0)) {
      advertencias.push(
        `«${d.nombre}»: ${d.paginasSinTexto.length} página(s) sin texto (planos o imágenes) no se analizaron: ${resumirPaginas(d.paginasSinTexto)}.`,
      );
    }
    if (plan.cobertura.metodo === "seleccion_relevante") {
      advertencias.push(
        `Los documentos superan el límite de análisis: se enviaron ${plan.cobertura.paginasAnalizadas} de ${plan.cobertura.paginasTotales} páginas (las más relacionadas con plazos, multas, garantías, pagos, personal clave, subcontratación y modificaciones). Lo que figura como «no está en el documento» vale solo para las páginas analizadas.`,
      );
    }
    for (const h of buscarIntentosInyeccion(documentos)) {
      advertencias.push(
        `Posible intento de manipulación: «${h.documento}», pág. ${h.pagina}, contiene texto dirigido a un asistente de IA («${h.fragmento}»). Se ignoró como instrucción; revísalo.`,
      );
    }

    // ── Prompt ────────────────────────────────────────────────────────────────────
    const nombresPrompt = new Map(documentos.map((d) => [d.id, nombreParaPrompt(d.nombre)]));
    const bloques = documentos.map((d) => ({
      etiqueta: `${d.id} ${ETIQUETA_ROL[d.rol]} ${nombresPrompt.get(d.id)}`,
      texto: armarContextoConPaginas(plan.seleccion.get(d.id) ?? [], {
        documentoId: d.id,
        documento: nombresPrompt.get(d.id),
      }),
    }));
    const usuario = armarMensajeUsuario({
      consulta: CONSULTA_REVISION,
      datosCalculados: {
        documentos: documentos.map((d) => ({ id: d.id, nombre: nombresPrompt.get(d.id), rol: d.rol, rolEtiqueta: ETIQUETA_ROL[d.rol] })),
        cobertura:
          plan.cobertura.metodo === "completo"
            ? "Se entregaron TODAS las páginas con texto."
            : `Solo se entregó una SELECCIÓN de páginas (${plan.cobertura.paginasAnalizadas} de ${plan.cobertura.paginasTotales}).`,
      },
      documentos: bloques,
    });

    // ── Modelo ────────────────────────────────────────────────────────────────────
    const generar = deps.generar ?? generarJSON;
    const { datos, modelo } = await generar({
      sistema: construirSistema(INSTRUCCIONES_REVISOR),
      usuario,
      esquemaGemini: esquemaGeminiDesdeZod(SalidaModeloSchema),
      zodSchema: SalidaModeloSchema,
      temperatura: 0.1,
      // Una revisión larga tarda; maxDuration de la ruta es 300 s.
      timeoutMs: 200_000,
      retry: { retries: 1 },
    });

    // ── Verificación y cálculo (código, no modelo) ────────────────────────────────
    const verificador = crearVerificador(Object.fromEntries(documentos.map((d) => [d.id, d.paginas])));
    const valores = await (deps.valoresUnidad ?? valoresUnidadAdmin)(inicio).catch(() => null);
    const analisis = ensamblarAnalisis(datos, {
      verificar: (c) => verificador.verificar(c),
      resolverDocumento: crearResolvedorDocumento(documentos),
      buscarApariciones: crearBuscadorApariciones(documentos),
      cobertura: plan.cobertura,
      advertencias,
      valoresUnidad: valores,
    });

    const ts = ahora(deps).toISOString();
    const trazabilidad: MetadatosTrazabilidad = {
      modelo,
      versionPrompt: VERSION_PROMPT,
      creadoPor: p.uid,
      creadoEn: ts,
      entradasHash: cacheKey,
    };
    await r.guardarResultadoBase(p.proyectoId, p.revisionId, { cacheKey, analisis, trazabilidad });
    await r.modificar(p.proyectoId, p.revisionId, () => ({
      cambios: { ...camposAnalisis(analisis, { cacheKey, hashEntradas, trazabilidad, ts }), analizandoDesde: null },
      resultado: undefined,
    }));
    return { revision: aVista(exigirRevision(await r.obtener(p.proyectoId, p.revisionId))), desdeCache: false };
  } catch (err) {
    await liberar();
    throw err;
  }
}

function resumirPaginas(paginas: readonly number[]): string {
  const vistas = paginas.slice(0, 12).join(", ");
  return paginas.length > 12 ? `${vistas}…` : vistas;
}

/** Campos del documento de revisión que produce un análisis (siempre vuelve a borrador). */
function camposAnalisis(
  a: AnalisisContrato,
  m: { cacheKey: string; hashEntradas: string; trazabilidad: MetadatosTrazabilidad; ts: string },
): Record<string, unknown> {
  return sinUndefined({
    ...a,
    analizada: true,
    estado: "borrador" as EstadoAsistente,
    reconoceNoVerificadas: false,
    cacheKey: m.cacheKey,
    hashEntradas: m.hashEntradas,
    trazabilidad: m.trazabilidad,
    actualizadoEn: m.ts,
  });
}

// ── Edición humana ────────────────────────────────────────────────────────────

const CAMBIOS_DE_CONTENIDO: ReadonlyArray<keyof CambiosRiesgo> = ["titulo", "descripcion", "accionSugerida", "severidad"];

export async function editarRiesgo(
  deps: DepsContratos,
  p: { proyectoId: string; revisionId: string; riesgoId: string; cambios: CambiosRiesgo },
): Promise<VistaRevision> {
  await repo(deps).modificar(p.proyectoId, p.revisionId, (actual) => {
    exigirEditable(actual);
    const riesgos = actual.riesgos ?? [];
    const idx = riesgos.findIndex((x) => x.id === p.riesgoId);
    if (idx < 0) throw new ErrorAsistente("proyecto_no_encontrado", "Riesgo no encontrado.");
    const nuevo = aplicarCambiosRiesgo(riesgos[idx], p.cambios);
    const copia = riesgos.slice();
    copia[idx] = nuevo;
    const previo = riesgos[idx] as unknown as Record<string, unknown>;
    const toca = CAMBIOS_DE_CONTENIDO.some((k) => p.cambios[k] !== undefined && p.cambios[k] !== previo[k]);
    const estado: EstadoAsistente = actual.estado === "revisado" && toca ? "borrador" : actual.estado;
    return { cambios: { riesgos: copia, estado, actualizadoEn: ahora(deps).toISOString() }, resultado: undefined };
  });
  return obtenerRevision(deps, p.proyectoId, p.revisionId);
}

export async function editarConflicto(
  deps: DepsContratos,
  p: { proyectoId: string; revisionId: string; conflictoId: string; estado: "pendiente" | "revisado" | "descartado" },
): Promise<VistaRevision> {
  await repo(deps).modificar(p.proyectoId, p.revisionId, (actual) => {
    exigirEditable(actual);
    const conflictos = actual.conflictos ?? [];
    if (!conflictos.some((c) => c.id === p.conflictoId)) {
      throw new ErrorAsistente("proyecto_no_encontrado", "Conflicto no encontrado.");
    }
    return {
      cambios: {
        conflictos: conflictos.map((c) => (c.id === p.conflictoId ? { ...c, estado: p.estado } : c)),
        actualizadoEn: ahora(deps).toISOString(),
      },
      resultado: undefined,
    };
  });
  return obtenerRevision(deps, p.proyectoId, p.revisionId);
}

export async function renombrarRevision(
  deps: DepsContratos,
  p: { proyectoId: string; revisionId: string; titulo: string },
): Promise<VistaRevision> {
  const titulo = p.titulo.replace(/\s+/g, " ").trim().slice(0, 160);
  if (!titulo) throw new ErrorAsistente("solicitud_invalida", "Escribe un nombre para la revisión.");
  await repo(deps).modificar(p.proyectoId, p.revisionId, (actual) => {
    exigirEditable(actual);
    return { cambios: { titulo, actualizadoEn: ahora(deps).toISOString() }, resultado: undefined };
  });
  return obtenerRevision(deps, p.proyectoId, p.revisionId);
}

/**
 * Cambia el estado de la revisión (borrador → revisado → emitido).
 * Pasar a «revisado» exige que el análisis esté al día y, si quedan citas NO
 * verificadas entre lo vigente, que la persona las haya visto y lo reconozca.
 */
export async function cambiarEstadoRevision(
  deps: DepsContratos,
  p: { proyectoId: string; revisionId: string; estado: EstadoAsistente; reconoceNoVerificadas?: boolean },
): Promise<VistaRevision> {
  await repo(deps).modificar(p.proyectoId, p.revisionId, (actual) => {
    if (!transicionValida(actual.estado, p.estado)) {
      throw new ErrorAsistente("solicitud_invalida", `No se puede pasar de «${actual.estado}» a «${p.estado}».`);
    }
    if (p.estado !== "borrador") {
      if (!actual.analizada) throw new ErrorAsistente("solicitud_invalida", "Primero analiza los documentos.");
      if (actual.hashEntradas !== huellaEntradas(actual.documentos)) {
        throw new ErrorAsistente("solicitud_invalida", "Los documentos cambiaron desde el último análisis: vuelve a analizar antes de revisar.");
      }
    }
    if (p.estado === "revisado") {
      const n = contarNoVerificadasVigentes(actual);
      if (n > 0 && !p.reconoceNoVerificadas) {
        throw new ErrorAsistente(
          "solicitud_invalida",
          `Hay ${n} cita(s) no verificadas. Revísalas (o descarta esos riesgos) y confirma que las viste antes de pasar a «revisado».`,
        );
      }
    }
    return {
      cambios: {
        estado: p.estado,
        reconoceNoVerificadas: p.estado === "revisado" ? Boolean(p.reconoceNoVerificadas) : actual.reconoceNoVerificadas ?? false,
        actualizadoEn: ahora(deps).toISOString(),
      },
      resultado: undefined,
    };
  });
  return obtenerRevision(deps, p.proyectoId, p.revisionId);
}

// ── Validación de ids que llegan por query / body ─────────────────────────────

/** Ids de revisión/documento: solo caracteres seguros (se usan como ruta de Firestore). */
export function idSeguro(valor: unknown, nombre: string): string {
  if (typeof valor !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(valor)) {
    throw new ErrorAsistente("solicitud_invalida", `Falta o es inválido el campo «${nombre}».`);
  }
  return valor;
}
