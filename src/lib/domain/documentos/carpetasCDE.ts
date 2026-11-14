/**
 * OBRAPRO CHILE — Documentación del proyecto (CDE): reglas puras.
 *
 * Carpetas fijas del repositorio documental de una obra y las validaciones de
 * subida. Sin dependencias de Firebase para poder probarlas sin red.
 *
 * Las carpetas son una organización de la pantalla, no una exigencia
 * normativa: no se declara qué documentos «debe» tener una obra.
 */

export interface CarpetaCDE {
  id: string;
  nombre: string;
  descripcion: string;
}

export const CARPETAS_CDE: readonly CarpetaCDE[] = [
  { id: "planos", nombre: "Planos", descripcion: "Arquitectura, estructura y especialidades." },
  { id: "especificaciones", nombre: "Especificaciones técnicas", descripcion: "EETT, memorias y pliegos." },
  { id: "certificados", nombre: "Certificados y ensayos", descripcion: "Certificados de materiales, ensayos de laboratorio y protocolos." },
  { id: "permisos", nombre: "Permisos y recepciones", descripcion: "Permisos, declaraciones y recepciones de obra." },
  { id: "contratos", nombre: "Contratos y actas", descripcion: "Contratos, actas de reunión y comunicaciones formales." },
  { id: "otros", nombre: "Otros", descripcion: "Todo lo que no calza en las otras carpetas." },
] as const;

export const CARPETA_CDE_POR_DEFECTO = CARPETAS_CDE[0].id;

/** Límite de la pantalla (no de Storage) para evitar subidas que se cortan en terreno. */
export const MAX_BYTES_ARCHIVO_CDE = 25 * 1024 * 1024; // 25 MB

export function esCarpetaCDE(id: string): boolean {
  return CARPETAS_CDE.some((c) => c.id === id);
}

export function nombreCarpetaCDE(id: string): string {
  return CARPETAS_CDE.find((c) => c.id === id)?.nombre ?? id;
}

export type EstadoDocumentoCDE = "Aprobado" | "Pendiente" | "Rechazado";

export const ESTADOS_DOCUMENTO_CDE: readonly EstadoDocumentoCDE[] = ["Pendiente", "Aprobado", "Rechazado"];

/** null si el archivo se puede subir; si no, el motivo para mostrarle al usuario. */
export function validarArchivoCDE(file: { name: string; size: number }): string | null {
  if (!file.name || !file.name.trim()) return "El archivo no tiene nombre.";
  if (file.size <= 0) return `«${file.name}» está vacío.`;
  if (file.size > MAX_BYTES_ARCHIVO_CDE) {
    return `«${file.name}» pesa ${(file.size / (1024 * 1024)).toFixed(1)} MB y el máximo es ${MAX_BYTES_ARCHIVO_CDE / (1024 * 1024)} MB.`;
  }
  return null;
}

export interface ResumenCDE {
  total: number;
  aprobados: number;
  pendientes: number;
  rechazados: number;
}

export function resumirDocumentosCDE(docs: ReadonlyArray<{ estado: EstadoDocumentoCDE }>): ResumenCDE {
  return {
    total: docs.length,
    aprobados: docs.filter((d) => d.estado === "Aprobado").length,
    pendientes: docs.filter((d) => d.estado === "Pendiente").length,
    rechazados: docs.filter((d) => d.estado === "Rechazado").length,
  };
}

/** Fecha ISO «YYYY-MM-DD» → «DD-MM-YYYY» (formato de la UI en Chile). Devuelve lo recibido si no calza. */
export function fechaCorta(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso;
}
