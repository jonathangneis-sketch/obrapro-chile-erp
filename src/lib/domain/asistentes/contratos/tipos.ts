/**
 * Tipos de lo que se PERSISTE y se muestra del Revisor de contratos.
 * Colección: `proyectos/{proyectoId}/asistente_contratos/{revisionId}` (solo
 * servidor escribe). Ver DATA_MODEL.md.
 */
import type { EstadoAsistente, MetadatosTrazabilidad } from "@/lib/ai/asistentes/tipos";
import type { CategoriaRiesgo, EstadoRiesgo, RolDocumento, Severidad, TipoImpacto } from "./constantes";
import type {
  ImpactoPenalidad,
  MontoExtraido,
  ParametroPenalidad,
  TipoDias,
  UnidadMonetaria,
} from "./penalidades";

/** Cita ya verificada en el servidor. `verificada:false` se muestra como "No verificada". */
export interface CitaGuardada {
  documentoId: string;
  documento: string;
  pagina: number;
  cita: string;
  verificada: boolean;
  coincidencia?: "exacta" | "aproximada";
  diferencias?: number;
  motivo?: string;
  /** Si la cita está en otra página (motivo `otra_pagina`). */
  paginaEncontrada?: number;
  /** Texto REAL del documento que respalda la cita. */
  extracto?: string;
}

export interface DocumentoRevision {
  /** "d1", "d2"… dentro de la revisión (es el `documentoId` que ve el modelo). */
  id: string;
  nombre: string;
  rol: RolDocumento;
  origen: "pdf" | "texto";
  /** Hash SHA-256 del contenido (detecta duplicados y alimenta la caché). */
  hash: string;
  paginas: number;
  /** Páginas con texto. */
  paginasConTexto: number;
  /** Sin texto extraíble (PDF escaneado): requiere OCR y se EXCLUYE del análisis. */
  escaneado: boolean;
  /** Algunas páginas sin texto (planos, láminas): se avisan y no se analizan. */
  paginasSinTexto: number[];
  /** Motivo de exclusión del análisis (si `excluido`). */
  excluido: boolean;
  motivoExclusion?: string;
  caracteres: number;
  subidoPor: string;
  subidoEn: string;
}

export interface RiesgoContrato {
  id: string;
  categoria: CategoriaRiesgo;
  clausula: string;
  titulo: string;
  descripcion: string;
  severidad: Severidad;
  accionSugerida: string;
  impacto: { tipo: TipoImpacto; descripcion: string; penalidadId: string | null };
  cita: CitaGuardada;
  /** Estado que le da la persona. */
  estado: EstadoRiesgo;
  /** La persona cambió texto o severidad respecto de lo generado. */
  editado: boolean;
  severidadOriginal?: Severidad;
  nota?: string;
}

export interface ConflictoContrato {
  id: string;
  tema: string;
  descripcion: string;
  severidad: Severidad;
  accionSugerida: string;
  citaA: CitaGuardada;
  citaB: CitaGuardada;
  /** `true` si los dos lados están en documentos distintos. */
  entreDocumentos: boolean;
  estado: EstadoRiesgo;
}

export interface NoEncontradoContrato {
  categoria: CategoriaRiesgo;
  tema: string;
  detalle: string;
  /** Páginas que mencionan los términos del tema: el asistente dice que no está, pero conviene mirar. */
  posiblesApariciones: Array<{ documentoId: string; documento: string; pagina: number }>;
}

export interface PenalidadContrato {
  parametro: ParametroPenalidad;
  descripcion: string;
  cita: CitaGuardada;
  impacto: ImpactoPenalidad;
  /** Cifras del parámetro que la cita NO contiene (el modelo pudo inventarlas). */
  cifrasNoRespaldadas: string[];
  /** Correcciones que hizo el código al extraer (p. ej. unidad declarada que la cita no respalda). */
  ajustes: string[];
  /** Entra a los totales solo si la cita es verificada y todas sus cifras están en la cita. */
  incluidaEnTotales: boolean;
  motivoExclusion?: string;
}

export interface DatosContratoGuardados {
  montoContrato: (MontoExtraido & { cita: CitaGuardada }) | null;
  plazoContractual: { dias: number | null; tipoDias: TipoDias; texto: string; cita: CitaGuardada } | null;
}

export interface ResumenImpacto {
  penalidades: number;
  /** Con monto calculado (estado "calculado"). */
  calculadas: number;
  /** Calculadas solo en parte o con datos que faltan. */
  incompletas: number;
  /** Con unidad que el texto no deja clara. */
  unidadNoDeterminada: number;
  /** Fuera de los totales por cita no verificada o cifras no respaldadas. */
  excluidas: number;
  /** Sin tope: la multa crece sin límite. */
  sinTope: number;
  /** Suma de topes por unidad, solo cláusulas incluidas. Referencial: las cláusulas pueden superponerse. */
  exposicionMaximaPorUnidad: Array<{ unidad: UnidadMonetaria; monto: number; clausulas: number }>;
  /** Suma de la exposición máxima en CLP, solo si TODAS las unidades tienen valor de cambio. */
  exposicionMaximaCLPReferencial: number | null;
  /** Menor cantidad de días de atraso tras la cual alguna multa llega a su tope. */
  diasMinimosHastaTope: number | null;
  notas: string[];
}

export interface Cobertura {
  metodo: "completo" | "seleccion_relevante";
  paginasTotales: number;
  paginasAnalizadas: number;
  /** Solo con `seleccion_relevante`: páginas que NO se enviaron al asistente. */
  paginasOmitidas: Array<{ documentoId: string; documento: string; paginas: number[] }>;
}

export interface ValoresUnidad {
  UF: number | null;
  UTM: number | null;
  fecha: string | null;
  fuente: string | null;
}

export interface AnalisisContrato {
  riesgos: RiesgoContrato[];
  conflictos: ConflictoContrato[];
  noEncontrado: NoEncontradoContrato[];
  penalidades: PenalidadContrato[];
  datosContrato: DatosContratoGuardados;
  impacto: ResumenImpacto;
  resumenVerificacion: { total: number; verificadas: number; noVerificadas: number };
  advertencias: string[];
  cobertura: Cobertura;
  valoresUnidad: ValoresUnidad | null;
}

export interface RevisionContrato extends Partial<AnalisisContrato> {
  id: string;
  proyectoId: string;
  titulo: string;
  estado: EstadoAsistente;
  documentos: DocumentoRevision[];
  /** `true` cuando ya se corrió el análisis. */
  analizada: boolean;
  /** Hash de los documentos analizados + versión de prompt (clave de caché). */
  cacheKey?: string;
  /** Hash solo de los documentos analizados (para saber si cambiaron desde el análisis). */
  hashEntradas?: string;
  /** ISO: hay un análisis en curso (evita pagar dos veces por un doble clic). */
  analizandoDesde?: string | null;
  trazabilidad?: MetadatosTrazabilidad;
  creadoPor: string;
  creadoEn: string;
  actualizadoEn: string;
  /** La persona reconoció que el informe tiene citas no verificadas al pasar a "revisado". */
  reconoceNoVerificadas?: boolean;
}

/** Fila del listado (sin el análisis completo). */
export interface ResumenRevision {
  id: string;
  titulo: string;
  estado: EstadoAsistente;
  analizada: boolean;
  documentos: number;
  riesgos: number;
  actualizadoEn: string;
}
