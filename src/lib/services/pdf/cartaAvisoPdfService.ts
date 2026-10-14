/**
 * OBRAPRO CHILE — Servicio de generación del PDF de Carta de Aviso (Art. 162 CT).
 *
 * SERVER-ONLY. Mismo patrón que los demás PDF services del proyecto.
 *
 * Ruta Storage: organizaciones/{orgId}/cartas-aviso/{cartaId}.pdf
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { createHash } from "node:crypto";
import { adminStorage } from "@/lib/firebaseAdmin";
import {
  CartaAvisoPdfDocument,
  type CartaAviso162,
} from "./generators/CartaAvisoPdfDocument";
import type { EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import type { CausalFiniquito } from "@/lib/domain/hr/finiquitoCalculos";

// ── Tipos ──────────────────────────────────────────────────────────────────────

export interface DatosTrabajadorCartaPdf {
  nombres: string;
  apellidos: string;
  rut: string;
  cargo?: string;
  fechaIngreso?: unknown;
}

export type DatosEmpresaCartaPdf = EmpresaDocumento;

export interface GenerarCartaPdfInput {
  carta: CartaAviso162;
  trabajador: DatosTrabajadorCartaPdf;
  empresa: DatosEmpresaCartaPdf;
  appOrigin: string;
}

export interface CartaPdfResultado {
  buffer: Buffer;
  pdfHash: string;
  contenidoHash: string;
  codigoVerificacion: string;
  storagePath: string;
  verificationUrl: string;
  numeroDocumento: string;
}

// Re-export para facilitar imports desde la UI
export type { CartaAviso162, CausalFiniquito };

// ── Helpers ────────────────────────────────────────────────────────────────────

function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function construirPayloadCanonico(c: CartaAviso162): string {
  return JSON.stringify({
    id: c.id,
    organizationId: c.organizationId,
    trabajadorId: c.trabajadorId,
    causal: c.causal,
    hechos: c.hechos,
    fechaTermino:
      typeof (c.fechaTermino as { toMillis?: () => number }).toMillis ===
      "function"
        ? (c.fechaTermino as { toMillis: () => number }).toMillis()
        : String(c.fechaTermino ?? ""),
    pagaIndemnizacionSustitutiva: c.pagaIndemnizacionSustitutiva,
    montoSustitutiva: c.montoSustitutiva,
    cotizacionesPagadas: c.cotizacionesPagadas,
  });
}

function formatearCodigo(hash: string): string {
  const h = hash.slice(0, 12).toUpperCase();
  return `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`;
}

export function numeroDocumentoCarta(
  c: Pick<CartaAviso162, "id" | "fechaTermino">,
): string {
  const sufijo =
    (c.id ?? "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(-6)
      .toUpperCase() || "000000";
  const ts = c.fechaTermino as { toDate?: () => Date };
  const fecha =
    typeof ts.toDate === "function"
      ? ts.toDate().toISOString().slice(0, 7)
      : new Date().toISOString().slice(0, 7);
  return `AVISO162-${fecha}-${sufijo}`;
}

export function rutaStorageCarta(
  c: Pick<CartaAviso162, "organizationId" | "id">,
): string {
  return `organizaciones/${c.organizationId}/cartas-aviso/${c.id}.pdf`;
}

// ── Función principal ──────────────────────────────────────────────────────────

/**
 * Genera el PDF de la carta de aviso y lo sube a Firebase Storage.
 * No escribe en Firestore: eso lo hace el route handler.
 */
export async function generarYSubirCartaPdf(
  input: GenerarCartaPdfInput,
): Promise<CartaPdfResultado> {
  const { carta, trabajador, empresa, appOrigin } = input;

  const contenidoHash = sha256(construirPayloadCanonico(carta));
  const codigoVerificacion = formatearCodigo(contenidoHash);
  const numero = numeroDocumentoCarta(carta);

  const verificationUrl =
    `${appOrigin.replace(/\/+$/, "")}/portal/verificar/${encodeURIComponent(carta.id ?? "")}` +
    `?c=${encodeURIComponent(codigoVerificacion)}&t=carta162`;

  const elemento = React.createElement(CartaAvisoPdfDocument, {
    carta,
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
  const storagePath = rutaStorageCarta(carta);

  await adminStorage()
    .file(storagePath)
    .save(buffer, {
      contentType: "application/pdf",
      metadata: {
        cacheControl: "private, max-age=0, no-store",
        metadata: {
          organizationId: carta.organizationId ?? "",
          trabajadorId: carta.trabajadorId ?? "",
          causal: carta.causal ?? "",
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
export async function descargarPdfCarta(
  storagePath: string,
): Promise<Buffer | null> {
  const file = adminStorage().file(storagePath);
  const [existe] = await file.exists();
  if (!existe) return null;
  const [buffer] = await file.download();
  return buffer;
}
