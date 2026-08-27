/**
 * Función pura para derivar el estado de un documento de cumplimiento de
 * empresa (F30-1, RIOHS, póliza mutual) a partir de su vencimiento. Ver
 * `@/types/documentosEmpresa` para el modelo de datos.
 */
import type { DocumentoEmpresa, EstadoDocumentoEmpresa } from "@/types/documentosEmpresa";

const DIAS_ALERTA_VENCIMIENTO = 30;

/**
 * Calcula el estado de un documento de empresa:
 * - "sin_subir": nunca se cargó un archivo.
 * - "vencido": tiene vencimiento y ya pasó.
 * - "por_vencer": vence dentro de los próximos 30 días.
 * - "vigente": sin vencimiento declarado (ej. póliza indefinida) o vence más allá de 30 días.
 */
export function calcularEstadoDocumentoEmpresa(
  doc: Pick<DocumentoEmpresa, "documentoUrl" | "vencimiento"> | undefined,
  ahora: Date = new Date(),
): EstadoDocumentoEmpresa {
  if (!doc?.documentoUrl) return "sin_subir";
  if (!doc.vencimiento) return "vigente";

  const vencimiento = new Date(`${doc.vencimiento}T23:59:59`);
  const diasRestantes = Math.floor((vencimiento.getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24));

  if (diasRestantes < 0) return "vencido";
  if (diasRestantes <= DIAS_ALERTA_VENCIMIENTO) return "por_vencer";
  return "vigente";
}
