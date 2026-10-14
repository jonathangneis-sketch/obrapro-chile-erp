/**
 * OBRAPRO CHILE — Render del PDF del reporte del domingo (SERVER-ONLY:
 * @react-pdf/renderer en Node). El PDF no se archiva: se genera al pedirlo a
 * partir del reporte guardado, así que refleja lo último que la persona editó
 * (las cifras son las del snapshot y no cambian).
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { ReporteSemanalPdf } from "@/lib/pdf/documentos/ReporteSemanalPdf";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import type { ReporteSemanalDoc } from "@/lib/domain/asistentes/reporteSemanal";

export async function generarPdfReporteSemanal(datos: {
  doc: ReporteSemanalDoc;
  org: Record<string, unknown> | null;
  integridadOk: boolean;
}): Promise<Buffer> {
  const elemento = React.createElement(ReporteSemanalPdf, {
    empresa: empresaDocumentoDesdeOrganizacion(datos.org),
    doc: datos.doc,
    integridadOk: datos.integridadOk,
  });
  return renderToBuffer(elemento as Parameters<typeof renderToBuffer>[0]);
}

/** Nombre de archivo seguro: `Reporte_semanal_2026-W42_Edificio_Los_Alerces.pdf`. */
export function nombreArchivoReporteSemanal(doc: Pick<ReporteSemanalDoc, "clave" | "cifras">): string {
  const obra = doc.cifras.proyecto.nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return `Reporte_semanal_${doc.clave}${obra ? `_${obra}` : ""}.pdf`;
}
