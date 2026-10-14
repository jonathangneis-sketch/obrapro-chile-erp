/**
 * ObraPro Chile — Revisor de contratos: vocabulario y límites (dominio puro).
 *
 * Lo comparten el servidor (esquema de salida, prompt), la API y la UI (que lo
 * importa directo, sin cargar la infraestructura de IA).
 */

/** Sube al cambiar el prompt, el esquema o la lógica de verificación: invalida la caché. */
export const VERSION_PROMPT = "revisor-contratos@v1";

export const CATEGORIAS_RIESGO = [
  "plazos_penalidades",
  "garantias_anticipos",
  "personal_clave",
  "consultas",
  "pagos_retenciones",
  "subcontratacion",
  "modificaciones_obra",
  "otras",
] as const;
export type CategoriaRiesgo = (typeof CATEGORIAS_RIESGO)[number];

export const ETIQUETA_CATEGORIA: Record<CategoriaRiesgo, string> = {
  plazos_penalidades: "Plazos, hitos y penalidades",
  garantias_anticipos: "Garantías y anticipos",
  personal_clave: "Personal clave exigido",
  consultas: "Consultas a formular",
  pagos_retenciones: "Pagos y retenciones",
  subcontratacion: "Subcontratación",
  modificaciones_obra: "Modificaciones y aumentos de obra",
  otras: "Otras",
};

export const SEVERIDADES = ["alta", "media", "baja"] as const;
export type Severidad = (typeof SEVERIDADES)[number];
export const ETIQUETA_SEVERIDAD: Record<Severidad, string> = {
  alta: "Alta",
  media: "Media",
  baja: "Baja",
};
/** Orden para ordenar de más a menos grave. */
export const PESO_SEVERIDAD: Record<Severidad, number> = { alta: 3, media: 2, baja: 1 };

export const ROLES_DOCUMENTO = ["bases", "tdr", "contrato", "expediente", "adenda", "consultas"] as const;
export type RolDocumento = (typeof ROLES_DOCUMENTO)[number];
export const ETIQUETA_ROL: Record<RolDocumento, string> = {
  bases: "Bases",
  tdr: "Términos de referencia (TDR)",
  contrato: "Contrato",
  expediente: "Expediente / antecedentes",
  adenda: "Adenda",
  consultas: "Respuestas a consultas",
};

/** Estado que la persona le da a cada riesgo (independiente del estado del informe). */
export const ESTADOS_RIESGO = ["pendiente", "revisado", "descartado"] as const;
export type EstadoRiesgo = (typeof ESTADOS_RIESGO)[number];
export const ETIQUETA_ESTADO_RIESGO: Record<EstadoRiesgo, string> = {
  pendiente: "Pendiente",
  revisado: "Revisado",
  descartado: "Descartado",
};

export const TIPOS_IMPACTO = ["dinero", "plazo", "dinero_y_plazo", "no_cuantificable"] as const;
export type TipoImpacto = (typeof TIPOS_IMPACTO)[number];
export const ETIQUETA_TIPO_IMPACTO: Record<TipoImpacto, string> = {
  dinero: "Impacto en dinero",
  plazo: "Impacto en plazo",
  dinero_y_plazo: "Impacto en dinero y plazo",
  no_cuantificable: "No cuantificable con el texto",
};

// ── Límites (principio 7: nada se trunca en silencio) ────────────────────────

/** Documentos por revisión. */
export const MAX_DOCUMENTOS = 8;
/** Páginas entre todos los documentos de una revisión (cada página es un doc de Firestore). */
export const MAX_PAGINAS_TOTALES = 400;
/**
 * Tamaño máximo por archivo. Vercel rechaza cuerpos de más de 4,5 MB en
 * funciones serverless, así que 4 MB es el techo REAL aunque el extractor de
 * PDF acepte 15 MB: mejor un mensaje claro aquí que un 413 mudo de la plataforma.
 */
export const MAX_BYTES_ARCHIVO = 4 * 1024 * 1024;
/** Texto pegado a mano (sin archivo). */
export const MAX_CHARS_TEXTO_PEGADO = 400_000;
/** Un solo "página" de texto no puede pasar de esto (límite de 1 MiB por doc de Firestore). */
export const MAX_CHARS_PAGINA = 100_000;
/** Caracteres de documentos que se mandan al modelo en la revisión. Sobre esto se elige por relevancia. */
export const MAX_CHARS_ANALISIS = 300_000;
/** Tamaño objetivo de cada "página" cuando el origen es texto sin saltos de página. */
export const CHARS_POR_SECCION_TEXTO = 3_000;

/** Revisiones que devuelve el listado. */
export const MAX_REVISIONES_LISTADO = 50;

/**
 * Temas que toda revisión de contrato de obra debe cubrir. El modelo debe
 * encontrarlos (y citarlos en un riesgo) o declararlos en `noEncontrado`: no
 * puede quedarse callado. Es también la lista que el prompt le entrega.
 */
export const TEMAS_REVISION: ReadonlyArray<{ categoria: CategoriaRiesgo; tema: string }> = [
  { categoria: "plazos_penalidades", tema: "Plazo de ejecución de las obras" },
  { categoria: "plazos_penalidades", tema: "Hitos o plazos parciales" },
  { categoria: "plazos_penalidades", tema: "Multas o penalidades por atraso" },
  { categoria: "plazos_penalidades", tema: "Ampliación de plazo" },
  { categoria: "garantias_anticipos", tema: "Garantía de seriedad de la oferta" },
  { categoria: "garantias_anticipos", tema: "Garantía de fiel cumplimiento del contrato" },
  { categoria: "garantias_anticipos", tema: "Anticipo y su garantía" },
  { categoria: "garantias_anticipos", tema: "Garantía de correcta ejecución o retención de garantía" },
  { categoria: "personal_clave", tema: "Personal clave exigido (profesionales, experiencia, dedicación)" },
  { categoria: "personal_clave", tema: "Reemplazo de personal clave" },
  { categoria: "pagos_retenciones", tema: "Forma y plazo de pago (estados de pago)" },
  { categoria: "pagos_retenciones", tema: "Retenciones sobre los pagos" },
  { categoria: "pagos_retenciones", tema: "Reajustabilidad" },
  { categoria: "subcontratacion", tema: "Subcontratación (si se permite, límites y autorización)" },
  { categoria: "modificaciones_obra", tema: "Aumento o disminución de obras" },
  { categoria: "modificaciones_obra", tema: "Obras extraordinarias u obras adicionales" },
  { categoria: "modificaciones_obra", tema: "Término anticipado del contrato" },
  { categoria: "otras", tema: "Orden de prelación de los documentos" },
  { categoria: "otras", tema: "Seguros exigidos" },
  { categoria: "otras", tema: "Recepción provisoria y definitiva" },
];
