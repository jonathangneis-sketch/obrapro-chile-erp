/**
 * OBRAPRO CHILE — Render y almacenamiento del PDF de Finiquito.
 *
 * SERVER-ONLY (usa `firebase-admin`). Nunca importar desde un componente
 * "use client".
 *
 * Flujo idéntico a `liquidacionPdfService.ts`:
 *   1. Genera un número de documento legible (FIN-YYYY-XXXXXX).
 *   2. Renderiza el PDF UNA sola vez en Node con @react-pdf/renderer.
 *   3. Calcula SHA-256 de los bytes.
 *   4. Sube a Firebase Storage con ruta determinística — re-emitir el mismo
 *      finiquito sobrescribe en vez de dejar huérfanos.
 *   5. Actualiza el campo `urlDocumento` y `pdfStoragePath` en Firestore
 *      para que el Portal del Trabajador y RRHH sirvan siempre el mismo archivo.
 *
 * El PDF no se genera nunca en el navegador: eso produciría un documento
 * local sin trazabilidad, sin archivar y diferente del que vería el trabajador.
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { createHash } from "node:crypto";
import { adminDb, adminStorage } from "@/lib/firebaseAdmin";
import { guardarPdfTolerante, leerPdfTolerante } from "@/lib/services/pdf/storageTolerante";
import type { Finiquito } from "@/types/rrhh";
import { FiniquitoPdfDocument } from "./generators/FiniquitoPdfDocument";

// ── Tipos ──────────────────────────────────────────────────────────────────────

export interface DatosTrabajadorFiniquitoPdf {
  nombres: string;
  apellidos: string;
  rut: string;
  cargo?: string;
  fechaIngreso?: unknown;
}

/** Membrete de la empresa (con su logo) — ver `@/lib/pdf/marca/empresaDocumento`. */
export type DatosEmpresaFiniquitoPdf = import("@/lib/pdf/marca/empresaDocumento").EmpresaDocumento;

export interface GenerarFiniquitoPdfInput {
  finiquito: Finiquito;
  trabajador: DatosTrabajadorFiniquitoPdf;
  empresa: DatosEmpresaFiniquitoPdf;
}

export interface FiniquitoPdfResultado {
  buffer: Buffer;
  pdfHash: string;
  storagePath: string;
  /** `false` si Storage no estaba disponible: el PDF existe sólo en memoria. */
  almacenado: boolean;
  numeroDocumento: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function sha256(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/**
 * Número de documento legible: `FIN-YYYY-XXXXXX`.
 *
 * NO es un correlativo tributario. Es una referencia estable para que RRHH
 * y el trabajador puedan identificar el documento en cualquier canal.
 */
export function numeroDocumentoFiniquito(finiquito: Finiquito): string {
  const year = finiquito.fechaTermino?.toDate
    ? finiquito.fechaTermino.toDate().getFullYear()
    : new Date().getFullYear();
  const sufijo = finiquito.id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
  return `FIN-${year}-${sufijo || "000000"}`;
}

/** Ruta determinística en Storage. Re-generar sobrescribe (no crea huérfanos). */
export function rutaStorageFiniquito(finiquito: Pick<Finiquito, "organizationId" | "id">): string {
  return `organizaciones/${finiquito.organizationId}/finiquitos/${finiquito.id}.pdf`;
}

// ── Generación principal ───────────────────────────────────────────────────────

/**
 * Genera el PDF, lo sube a Storage y actualiza el campo `urlDocumento` del
 * finiquito en Firestore.
 *
 * Retorna el buffer (para servir via streaming en el route handler) y los
 * metadatos del archivo guardado.
 */
export async function generarYSubirFiniquitoPdf(
  input: GenerarFiniquitoPdfInput,
): Promise<FiniquitoPdfResultado> {
  const { finiquito, trabajador, empresa } = input;

  const numDoc = numeroDocumentoFiniquito(finiquito);

  const elemento = React.createElement(FiniquitoPdfDocument, {
    finiquito,
    trabajador,
    empresa,
    numeroDocumento: numDoc,
  });

  const buffer = await renderToBuffer(
    elemento as Parameters<typeof renderToBuffer>[0],
  );
  const pdfHash     = sha256(buffer);
  const storagePath = rutaStorageFiniquito(finiquito);

  // Archivar en Storage (datos personales: sin caché). Si el bucket no existe
  // el finiquito se emite igual y el PDF se regenera al pedirlo.
  const almacenado = await guardarPdfTolerante(storagePath, buffer, {
    organizationId:  finiquito.organizationId,
    trabajadorId:    finiquito.trabajadorId,
    pdfSha256:       pdfHash,
    numeroDocumento: numDoc,
  });

  // La descarga real siempre va por el route handler (streaming autenticado);
  // la URL firmada de larga duración sólo se guarda si el archivo existe.
  let signedUrl: string | undefined;
  if (almacenado) {
    try {
      [signedUrl] = await adminStorage()
        .file(storagePath)
        .getSignedUrl({
          action:  "read",
          expires: Date.now() + 10 * 365 * 24 * 60 * 60 * 1000,
        });
    } catch (err) {
      console.warn("[finiquitoPdfService] No se pudo firmar la URL:", err instanceof Error ? err.message : err);
    }
  }

  // Persistir referencia en Firestore para que el portal del trabajador
  // y la lista de RRHH sepan que el PDF existe.
  await adminDb()
    .collection("finiquitos")
    .doc(finiquito.id)
    .update({
      ...(signedUrl ? { urlDocumento: signedUrl } : {}),
      ...(almacenado ? { pdfStoragePath: storagePath } : {}),
      pdfHash,
      numeroDocumento: numDoc,
      pdfEmitidoEn:   new Date().toISOString(),
    });

  return { buffer, pdfHash, storagePath, almacenado, numeroDocumento: numDoc };
}

/**
 * Descarga el PDF ya almacenado (para streaming autenticado).
 *
 * El route handler de RRHH y el portal del trabajador usan este método
 * en vez de repartir URLs firmadas de Storage directamente: así cada
 * descarga vuelve a verificar la sesión del solicitante.
 */
export async function descargarPdfFiniquito(storagePath: string): Promise<Buffer | null> {
  return leerPdfTolerante(storagePath);
}
