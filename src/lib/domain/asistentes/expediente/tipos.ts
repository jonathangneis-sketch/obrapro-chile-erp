/**
 * ObraPro Chile — Asistente «Cerebro del expediente»: tipos y vocabulario.
 *
 * Módulo PURO y seguro para el cliente (sin Node, sin Firebase): lo importan
 * tanto el servicio como los componentes de la UI.
 *
 * ⚠ Colecciones (todas SOLO-SERVIDOR, bajo la obra; ver DATA_MODEL.md):
 *   proyectos/{id}/asistente_expediente_docs/{docId}              → DocumentoExpediente
 *   proyectos/{id}/asistente_expediente_docs/{docId}/paginas/{n}  → PaginaExpediente
 *   proyectos/{id}/asistente_expediente_chats/{uid}               → ChatExpediente
 *   proyectos/{id}/asistente_expediente_cache/{clave}             → caché de respuestas
 * NO confundir con `expediente_docs` (raíz): ese es el expediente LEGAL de la
 * organización y no tiene relación con este asistente.
 */

import type { CitaVerificada } from "@/lib/ai/asistentes/citas";

export const TIPOS_DOCUMENTO = [
  "especificacion",
  "plano",
  "memoria",
  "consulta",
  "norma",
  "otro",
] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

export const ETIQUETA_TIPO: Record<TipoDocumento, string> = {
  especificacion: "Especificación técnica",
  plano: "Plano (PDF)",
  memoria: "Memoria",
  consulta: "Consulta / RFI",
  norma: "Norma / RNE",
  otro: "Otro",
};

export function esTipoDocumento(v: unknown): v is TipoDocumento {
  return typeof v === "string" && (TIPOS_DOCUMENTO as readonly string[]).includes(v);
}

/**
 * Estado de la capa de texto del PDF:
 *  - `con_texto`: se puede consultar.
 *  - `parcial`: tiene texto, pero algunas páginas no (láminas escaneadas); esas
 *    páginas quedan fuera de las respuestas.
 *  - `sin_texto`: escaneado, requiere OCR; el documento queda EXCLUIDO.
 */
export type EstadoTexto = "con_texto" | "parcial" | "sin_texto";

export const ETIQUETA_ESTADO_TEXTO: Record<EstadoTexto, string> = {
  con_texto: "Con texto",
  parcial: "Texto parcial",
  sin_texto: "Sin texto (requiere OCR)",
};

export interface DocumentoExpediente {
  /** Determinístico por contenido: `doc_` + 20 primeros hex del SHA-256 del archivo. */
  id: string;
  organizationId: string;
  tipo: TipoDocumento;
  titulo: string;
  nombreArchivo: string;
  /** Clave natural de versionado: mismo tipo + mismo título normalizado. */
  grupoId: string;
  /** Etiqueta de versión que declaró el usuario ("1", "Rev. B"…). */
  version: string;
  /** `true` en la versión más reciente de su grupo: es la que se consulta por defecto. */
  vigente: boolean;
  /** SHA-256 hex del archivo completo (dedupe y clave de caché). */
  hash: string;
  bytes: number;
  paginas: number;
  paginasConTexto: number;
  /** Páginas sin texto útil (láminas escaneadas): quedan fuera de las respuestas. */
  paginasSinTexto: number[];
  /** Páginas cuyo texto se recortó para caber en un documento de Firestore. */
  paginasRecortadas: number[];
  /** Páginas con texto que parece dirigido a la IA («ignora las instrucciones…»). */
  paginasSospechosas: number[];
  estadoTexto: EstadoTexto;
  storagePath: string;
  creadoPor: string;
  creadoEn: string;
}

/** Página guardada en `…/paginas/{n}`. */
export interface PaginaExpediente {
  pagina: number;
  texto: string;
  /** El texto original excedía el tope y se recortó. */
  recortada: boolean;
  caracteres: number;
}

/** Página con su documento, ya cargada para recuperación. */
export interface PaginaConDocumento {
  documentoId: string;
  documento: string;
  pagina: number;
  texto: string;
}

/** ¿Se puede consultar este documento en las respuestas? */
export function usableParaRespuestas(doc: Pick<DocumentoExpediente, "estadoTexto">): boolean {
  return doc.estadoTexto !== "sin_texto";
}

export type MotivoExclusion = "sin_texto" | "version_anterior" | "fuera_del_filtro";

export interface DocumentoExcluido {
  id: string;
  titulo: string;
  version: string;
  motivo: MotivoExclusion;
}

export const ETIQUETA_EXCLUSION: Record<MotivoExclusion, string> = {
  sin_texto: "Sin texto (requiere OCR): excluido de las respuestas",
  version_anterior: "Versión anterior: no se consulta por defecto",
  fuera_del_filtro: "Fuera del filtro elegido",
};

/** Qué documentos vio el asistente y cuáles se dejaron fuera (y por qué). */
export interface AlcanceConsulta {
  consultados: Array<{ id: string; titulo: string; version: string; paginasUsadas: number[] }>;
  excluidos: DocumentoExcluido[];
}

// ── Respuestas verificadas (lo que se persiste y se muestra) ─────────────────

export interface AfirmacionVerificada {
  texto: string;
  citas: CitaVerificada[];
  /** `verificada` = todas sus citas; `parcial` = alguna; `no_verificada` = ninguna. */
  estado: "verificada" | "parcial" | "no_verificada";
}

export interface RespuestaExpediente {
  afirmaciones: AfirmacionVerificada[];
  noEncontrado: string[];
  seguimientoSugerido: string | null;
  resumen: { totalCitas: number; verificadas: number; noVerificadas: number };
  alcance: AlcanceConsulta;
}

export type Severidad = "alta" | "media" | "baja";

export interface ContradiccionVerificada {
  tema: string;
  ladoA: CitaVerificada;
  ladoB: CitaVerificada;
  explicacion: string;
  severidad: Severidad;
  /** Ambos lados verificados. */
  verificada: boolean;
  /** Los dos lados citan el MISMO documento (puede ser una incoherencia interna o un error del modelo). */
  mismoDocumento: boolean;
}

export interface ComparacionExpediente {
  contradicciones: ContradiccionVerificada[];
  noEncontrado: string[];
  seguimientoSugerido: string | null;
  resumen: { totalCitas: number; verificadas: number; noVerificadas: number };
  alcance: AlcanceConsulta;
}

// ── Chat ──────────────────────────────────────────────────────────────────────

export type MensajeChat =
  | { id: string; rol: "usuario"; tipo: "pregunta"; texto: string; creadoEn: string }
  | { id: string; rol: "usuario"; tipo: "comparar"; texto: string; creadoEn: string }
  | { id: string; rol: "asistente"; tipo: "respuesta"; respuesta: RespuestaExpediente; creadoEn: string; modelo: string | null; desdeCache: boolean }
  | { id: string; rol: "asistente"; tipo: "comparacion"; comparacion: ComparacionExpediente; creadoEn: string; modelo: string | null; desdeCache: boolean };

export interface ChatExpediente {
  /** = uid del usuario: una conversación por persona y obra. */
  id: string;
  mensajes: MensajeChat[];
  actualizadoEn: string;
}
