/**
 * OBRAPRO CHILE — Servicio de generación del Comprobante de Feriado Legal.
 * SERVER-ONLY. Mismo patrón que liquidacionPdfService y contratoPdfService.
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { createHash } from "node:crypto";
import { adminStorage } from "@/lib/firebaseAdmin";
import { ComprobanteFeriadoPdfDocument } from "./generators/ComprobanteFeriadoPdfDocument";
import type { ComprobanteFeriadoProps } from "./generators/ComprobanteFeriadoPdfDocument";

function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function formatearCodigoVerificacion(hash: string): string {
  const h = hash.slice(0, 12).toUpperCase();
  return `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`;
}

export function rutaStorageComprobanteFeriado(orgId: string, solicitudId: string): string {
  return `organizaciones/${orgId}/comprobantes_feriado/${solicitudId}.pdf`;
}

export interface GenerarComprobanteFeriadoInput extends Omit<ComprobanteFeriadoProps, "codigoVerificacion"> {
  organizationId: string;
  solicitudId: string;
}

export interface ComprobanteFeriadoResultado {
  buffer: Buffer;
  pdfHash: string;
  codigoVerificacion: string;
  storagePath: string;
}

export async function generarYSubirComprobanteFeriado(
  input: GenerarComprobanteFeriadoInput,
): Promise<ComprobanteFeriadoResultado> {
  const payload = JSON.stringify({
    solicitudId:     input.solicitudId,
    trabajadorRut:   input.trabajadorRut,
    fechaInicio:     input.fechaInicio,
    fechaFin:        input.fechaFin,
    diasHabiles:     input.diasHabiles,
    saldoAnterior:   input.saldoAnterior,
    saldoRestante:   input.saldoRestante,
  });
  const contenidoHash      = sha256(payload);
  const codigoVerificacion  = formatearCodigoVerificacion(contenidoHash);

  const elemento = React.createElement(ComprobanteFeriadoPdfDocument, {
    ...input,
    codigoVerificacion,
  });

  const buffer  = await renderToBuffer(elemento as Parameters<typeof renderToBuffer>[0]);
  const pdfHash = sha256(buffer);

  const storagePath = rutaStorageComprobanteFeriado(input.organizationId, input.solicitudId);
  await adminStorage()
    .file(storagePath)
    .save(buffer, {
      contentType: "application/pdf",
      metadata: {
        cacheControl: "private, max-age=0, no-store",
        metadata: {
          organizationId: input.organizationId,
          trabajadorRut:  input.trabajadorRut,
          pdfSha256:      pdfHash,
        },
      },
    });

  return { buffer, pdfHash, codigoVerificacion, storagePath };
}
