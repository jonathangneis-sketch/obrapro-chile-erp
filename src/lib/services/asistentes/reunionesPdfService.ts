/**
 * OBRAPRO CHILE — Render del PDF del acta (SERVER-ONLY: @react-pdf/renderer en Node).
 * El acta no se archiva en Storage: se genera al pedirla a partir del estado
 * actual de la reunión, así que siempre refleja lo último que la persona editó.
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { ActaReunionPdf } from "@/lib/pdf/documentos/ActaReunionPdf";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import type { CompromisoConEstado, Reunion, Segmento } from "@/lib/domain/asistentes/reuniones/tipos";

export async function generarPdfActa(datos: {
  reunion: Reunion;
  segmentos: Segmento[];
  compromisos: CompromisoConEstado[];
  obraNombre: string | null;
  org: Record<string, unknown> | null;
}): Promise<Buffer> {
  const elemento = React.createElement(ActaReunionPdf, {
    empresa: empresaDocumentoDesdeOrganizacion(datos.org),
    obraNombre: datos.obraNombre,
    reunion: datos.reunion,
    segmentos: datos.segmentos,
    compromisos: datos.compromisos,
  });
  return renderToBuffer(elemento as Parameters<typeof renderToBuffer>[0]);
}

/** Nombre de archivo seguro: `Acta_2026-10-14_Coordinacion_semanal.pdf`. */
export function nombreArchivoActa(reunion: Pick<Reunion, "fecha" | "titulo">): string {
  const t = reunion.titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return `Acta_${reunion.fecha}${t ? `_${t}` : ""}.pdf`;
}
