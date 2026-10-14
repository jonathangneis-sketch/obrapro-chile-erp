/**
 * OBRAPRO CHILE — Servicio de generación y almacenamiento del PDF de Anexo de Contrato.
 *
 * SERVER-ONLY. Mismo patrón que `contratoPdfService.ts`:
 *   1. Hash del payload canónico (código de verificación impreso).
 *   2. Renderiza el PDF con @react-pdf/renderer en Node.
 *   3. Hash del archivo resultante (integridad del byte-stream).
 *   4. Sube a Firebase Storage con ruta determinística por anexo.
 *
 * Ruta Storage: organizaciones/{orgId}/contratos/anexos/{anexoId}.pdf
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { createHash } from "node:crypto";
import { adminStorage } from "@/lib/firebaseAdmin";
import {
  AnexoContratoPdfDocument,
  type AnexoContrato,
} from "./generators/AnexoContratoPdfDocument";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";

// ── Tipos ──────────────────────────────────────────────────────────────────────

export interface DatosTrabajadorAnexoPdf {
  nombres: string;
  apellidos: string;
  rut: string;
  cargo?: string;
}

export type DatosEmpresaAnexoPdf = EmpresaDocumento;

export interface GenerarAnexoPdfInput {
  anexo: AnexoContrato;
  trabajador: DatosTrabajadorAnexoPdf;
  empresa: DatosEmpresaAnexoPdf;
  /** Origen público de la app para la URL de verificación. */
  appOrigin: string;
}

export interface AnexoPdfResultado {
  buffer: Buffer;
  pdfHash: string;
  contenidoHash: string;
  codigoVerificacion: string;
  storagePath: string;
  verificationUrl: string;
  numeroDocumento: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function construirPayloadCanonico(a: AnexoContrato): string {
  return JSON.stringify({
    id: a.id,
    organizationId: a.organizationId,
    trabajadorId: a.trabajadorId,
    contratoId: a.contratoId,
    tipo: a.tipo,
    fechaModificacion:
      typeof (a.fechaModificacion as { toMillis?: () => number }).toMillis ===
      "function"
        ? (a.fechaModificacion as { toMillis: () => number }).toMillis()
        : String(a.fechaModificacion ?? ""),
    cargoNuevo: a.cargoNuevo,
    sueldoBaseNuevo: a.sueldoBaseNuevo,
    lugarNuevo: a.lugarNuevo,
    obraNombre: a.obraNombre,
    fechaTerminoNuevo:
      typeof (a.fechaTerminoNuevo as { toMillis?: () => number })?.toMillis ===
      "function"
        ? (a.fechaTerminoNuevo as { toMillis: () => number }).toMillis()
        : String(a.fechaTerminoNuevo ?? ""),
    clausulaLibre: a.clausulaLibre,
  });
}

function formatearCodigo(hash: string): string {
  const h = hash.slice(0, 12).toUpperCase();
  return `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`;
}

export function numeroDocumentoAnexo(
  a: Pick<AnexoContrato, "id" | "fechaModificacion">,
): string {
  const sufijo =
    (a.id ?? "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(-6)
      .toUpperCase() || "000000";
  const ts = a.fechaModificacion as { toDate?: () => Date };
  const fecha =
    typeof ts.toDate === "function"
      ? ts.toDate().toISOString().slice(0, 7)
      : new Date().toISOString().slice(0, 7);
  return `ANEXO-${fecha}-${sufijo}`;
}

export function rutaStorageAnexo(
  a: Pick<AnexoContrato, "organizationId" | "id">,
): string {
  return `organizaciones/${a.organizationId}/contratos/anexos/${a.id}.pdf`;
}

// ── Función principal ──────────────────────────────────────────────────────────

/**
 * Genera el PDF del anexo y lo sube a Firebase Storage.
 * No escribe en Firestore: eso lo hace el route handler.
 */
export async function generarYSubirAnexoPdf(
  input: GenerarAnexoPdfInput,
): Promise<AnexoPdfResultado> {
  const { anexo, trabajador, empresa, appOrigin } = input;

  const contenidoHash = sha256(construirPayloadCanonico(anexo));
  const codigoVerificacion = formatearCodigo(contenidoHash);
  const numero = numeroDocumentoAnexo(anexo);

  const verificationUrl =
    `${appOrigin.replace(/\/+$/, "")}/portal/verificar/${encodeURIComponent(anexo.id ?? "")}` +
    `?c=${encodeURIComponent(codigoVerificacion)}&t=anexo`;

  const elemento = React.createElement(AnexoContratoPdfDocument, {
    anexo,
    trabajador,
    empresa,
    codigoVerificacion,
    verificationUrl,
    numeroDocumento: numero,
  });

  const buffer = await renderToBuffer(
    elemento as Parameters<typeof renderToBuffer>[0],
  );
  const pdfHash = sha256(buffer);
  const storagePath = rutaStorageAnexo(anexo);

  await adminStorage()
    .file(storagePath)
    .save(buffer, {
      contentType: "application/pdf",
      metadata: {
        cacheControl: "private, max-age=0, no-store",
        metadata: {
          organizationId: anexo.organizationId ?? "",
          trabajadorId: anexo.trabajadorId ?? "",
          tipo: anexo.tipo ?? "",
          pdfSha256: pdfHash,
          contenidoSha256: contenidoHash,
        },
      },
    });

  return {
    buffer,
    pdfHash,
    contenidoHash,
    codigoVerificacion,
    storagePath,
    verificationUrl,
    numeroDocumento: numero,
  };
}

/** Descarga el buffer del PDF ya almacenado. */
export async function descargarPdfAnexo(
  storagePath: string,
): Promise<Buffer | null> {
  const file = adminStorage().file(storagePath);
  const [existe] = await file.exists();
  if (!existe) return null;
  const [buffer] = await file.download();
  return buffer;
}
