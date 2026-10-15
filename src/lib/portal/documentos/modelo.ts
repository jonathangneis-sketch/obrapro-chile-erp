/**
 * Forma de los documentos del trabajador, común a la API y a las pantallas
 * (Documentos y Remuneraciones). Lógica pura: sin React ni red.
 */

import { fechaLarga, periodoLargo } from "@/lib/portal/fechas";

export type CategoriaDocumento = "contrato" | "finiquito" | "seguridad" | "feriado" | "liquidacion";

/** `por_firmar`: espera la firma del trabajador. `firmado`: ya firmó. `disponible`: no se firma, solo se consulta. */
export type EstadoDocumento = "por_firmar" | "firmado" | "disponible";

export interface DocumentoPortal {
  /** Clave única en la lista (no es el id de Firestore: puede llevar prefijo). */
  clave: string;
  /** Id del documento en su colección, para la ruta de firma. */
  id: string;
  categoria: CategoriaDocumento;
  titulo: string;
  detalle: string | null;
  /** ISO 8601 o `yyyy-mm-dd`. Nunca otra forma. */
  fecha: string | null;
  /** Qué significa `fecha`: «Inicio», «Término», «Aprobado»… */
  fechaEtiqueta: string;
  estado: EstadoDocumento;
  firmadaEn: string | null;
  /** `POST` con `{ pin }` firma el documento. `null` si no se firma desde el portal. */
  rutaFirma: string | null;
  /** `GET` con sesión entrega el archivo. `null` si no hay copia digital. */
  rutaArchivo: string | null;
  /** Página del portal donde se atiende (liquidaciones por firmar). */
  enlace: string | null;
  /** Texto de ayuda propio del tipo (p. ej. qué significa firmar un finiquito). */
  nota: string | null;
}

export interface SeccionesDocumentos {
  porFirmar: DocumentoPortal[];
  contratos: DocumentoPortal[];
  finiquitos: DocumentoPortal[];
  seguridad: DocumentoPortal[];
  feriado: DocumentoPortal[];
}

/**
 * Reparte los documentos en las secciones del centro de Documentos. Lo que
 * espera firma aparece SOLO en «Por firmar» (no se repite en su sección: dos
 * veces el mismo documento confunde cuál es cuál).
 */
export function agruparDocumentos(docs: readonly DocumentoPortal[]): SeccionesDocumentos {
  const salida: SeccionesDocumentos = { porFirmar: [], contratos: [], finiquitos: [], seguridad: [], feriado: [] };
  for (const d of docs) {
    if (d.estado === "por_firmar") salida.porFirmar.push(d);
    else if (d.categoria === "contrato") salida.contratos.push(d);
    else if (d.categoria === "finiquito") salida.finiquitos.push(d);
    else if (d.categoria === "seguridad") salida.seguridad.push(d);
    else if (d.categoria === "feriado") salida.feriado.push(d);
    // Una liquidación firmada vive en Remuneraciones, no en este centro.
  }
  return salida;
}

export const TIPO_CONTRATO_TEXTO: Record<string, string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo fijo",
  por_faena: "Por obra o faena",
  subcontrato: "Subcontrato",
};

export function tipoContratoTexto(valor: unknown): string | null {
  if (typeof valor !== "string" || !valor.trim()) return null;
  return TIPO_CONTRATO_TEXTO[valor] ?? valor.replace(/_/g, " ");
}

/** «Indefinido · Maestro de 1ª», sin sobrantes cuando falta alguno. */
export function unirDetalle(...partes: (string | null | undefined | false)[]): string | null {
  const t = partes.filter((p): p is string => typeof p === "string" && p.trim() !== "").join(" · ");
  return t || null;
}

/** Periodos `yyyy-mm` válidos, del más reciente al más antiguo y sin repetir. */
export function periodosOrdenados(periodos: readonly unknown[]): string[] {
  const vistos = new Set<string>();
  for (const p of periodos) if (typeof p === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(p)) vistos.add(p);
  return [...vistos].sort((a, b) => b.localeCompare(a));
}

/**
 * ¿El contrato o finiquito tiene copia digital para abrir? Sirve el PDF que
 * generó el sistema (`pdfStoragePath`) o, en documentos antiguos, el archivo
 * cuya dirección quedó en `documentoUrl` / `urlDocumento`.
 */
export function tieneCopiaDigital(doc: object): boolean {
  const d = doc as { pdfStoragePath?: unknown; documentoUrl?: unknown; urlDocumento?: unknown };
  const hay = (v: unknown) => typeof v === "string" && v.trim() !== "";
  return hay(d.pdfStoragePath) || hay(d.documentoUrl) || hay(d.urlDocumento);
}

/** Título que ve el trabajador: la liquidación lleva su mes («Liquidación de septiembre de 2026»). */
export function tituloDocumento(d: Pick<DocumentoPortal, "categoria" | "titulo" | "detalle">): string {
  if (d.categoria === "liquidacion") {
    const mes = periodoLargo(d.detalle, "");
    return mes ? `Liquidación de ${mes}` : d.titulo;
  }
  return d.titulo;
}

/** Detalle que se muestra bajo el título (en la liquidación el mes ya va en el título). */
export function detalleDocumento(d: Pick<DocumentoPortal, "categoria" | "detalle">): string | null {
  return d.categoria === "liquidacion" ? null : d.detalle;
}

/** Líneas de fecha de un documento. Sin fecha válida no se escribe nada: nunca «Invalid Date». */
export function metaDocumento(d: Pick<DocumentoPortal, "fecha" | "fechaEtiqueta" | "estado" | "firmadaEn">): string[] {
  const meta: string[] = [];
  const fecha = fechaLarga(d.fecha, "");
  if (fecha) meta.push(`${d.fechaEtiqueta}: ${fecha}`);
  const firmada = fechaLarga(d.firmadaEn, "");
  if (d.estado === "firmado" && firmada) meta.push(`Firmado el ${firmada}`);
  return meta;
}
