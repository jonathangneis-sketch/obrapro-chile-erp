/**
 * OBRAPRO CHILE — Servicio de generación y almacenamiento del PDF de Contrato.
 *
 * SERVER-ONLY. Mismo patrón arquitectónico que `liquidacionPdfService.ts`:
 *  1. Genera el hash del contenido canónico (código de verificación impreso en el doc).
 *  2. Renderiza el PDF con @react-pdf/renderer (Node, sin Puppeteer/Chromium).
 *  3. Calcula el hash del archivo resultante (integridad del byte-stream).
 *  4. Sube a Firebase Storage con ruta determinística por contrato.
 *
 * La URL de verificación apunta a `/portal/verificar/[id]?c=[codigo]`.
 * El endpoint de verificación solo revela datos a quien tiene el código —
 * sin él, solo confirma si el id existe para evitar enumeración por fuerza bruta.
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { createHash } from "node:crypto";
import { adminStorage } from "@/lib/firebaseAdmin";
import type { ContratoTrabajo } from "@/types/rrhh";
import { ContratoPdfDocument } from "./generators/ContratoPdfDocument";

/* ── Tipos exportados ──────────────────────────────────────────────────────── */

export interface DatosTrabajadorContratoPdf {
  nombres: string;
  apellidos: string;
  rut: string;
  cargo?: string;
  direccion?: string;
  comuna?: string;
  nacionalidad?: string;
  estadoCivil?: string;
  fechaNacimiento?: unknown;
  afp?: string;
  prevision?: string;
  correo?: string;
}

export interface DatosEmpresaContratoPdf {
  nombre: string;
  rut: string;
  representante?: string;
  rutRepresentante?: string;
  direccion?: string;
  comuna?: string;
  giro?: string;
}

export interface GenerarContratoPdfInput {
  contrato: ContratoTrabajo;
  trabajador: DatosTrabajadorContratoPdf;
  empresa: DatosEmpresaContratoPdf;
  /** Origen público de la app para el QR/URL de verificación. */
  appOrigin: string;
}

export interface ContratoPdfResultado {
  buffer: Buffer;
  /** SHA-256 (hex) de los bytes del PDF. Nunca impreso en el propio PDF. */
  pdfHash: string;
  /** SHA-256 (hex) del payload canónico del contrato (impreso en el doc). */
  contenidoHash: string;
  /** Formato corto del contenidoHash: XXXX-XXXX-XXXX */
  codigoVerificacion: string;
  storagePath: string;
  verificationUrl: string;
}

/* ── Funciones auxiliares ──────────────────────────────────────────────────── */

function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/**
 * Payload canónico: campos inmutables del contrato que definen su contenido
 * legal. Si cualquiera de ellos cambia, el código de verificación cambia
 * también → se detecta cualquier manipulación posterior.
 */
function construirPayloadCanonico(c: ContratoTrabajo): string {
  return JSON.stringify({
    id:              c.id,
    organizationId:  c.organizationId,
    trabajadorId:    c.trabajadorId,
    trabajadorRut:   c.trabajadorRut,
    tipoContrato:    c.tipoContrato,
    cargo:           c.cargo,
    sueldoBase:      c.sueldoBase,
    fechaInicio:     c.fechaInicio?.toMillis?.() ?? String(c.fechaInicio),
    fechaTermino:    c.fechaTermino?.toMillis?.() ?? String(c.fechaTermino ?? ""),
    // Menciones del Art. 10 persistidas desde 0.19.0. Ausentes en contratos
    // anteriores → JSON.stringify las omite y su código de verificación no cambia.
    funciones:              c.funciones,
    lugarTrabajo:           c.lugarTrabajo,
    jornadaTipo:            c.jornadaTipo,
    jornadaHorasSemanales:  c.jornadaHorasSemanales,
    horario:                c.horario,
    colacionMinutos:        c.colacionMinutos,
    formaPago:              c.formaPago,
    periodoPago:            c.periodoPago,
    lugarCelebracion:       c.lugarCelebracion,
    fechaCelebracion:       c.fechaCelebracion,
  });
}

function formatearCodigoVerificacion(hash: string): string {
  const h = hash.slice(0, 12).toUpperCase();
  return `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`;
}

/** Número de documento legible: "CONTRATO-2026-08-ABCDEF" */
export function numeroDocumentoContrato(c: ContratoTrabajo): string {
  const sufijo = (c.id ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase() || "000000";
  const fecha = c.fechaInicio?.toDate?.()
    ? c.fechaInicio.toDate().toISOString().slice(0, 7)
    : new Date().toISOString().slice(0, 7);
  return `CONTRATO-${fecha}-${sufijo}`;
}

/** Ruta determinística en Storage. Re-emitir sobrescribe sin huérfanos. */
export function rutaStorageContrato(c: Pick<ContratoTrabajo, "organizationId" | "id">): string {
  return `organizaciones/${c.organizationId}/contratos/${c.id}.pdf`;
}

/* ── Función principal ─────────────────────────────────────────────────────── */

/**
 * Genera el PDF del contrato y lo sube a Firebase Storage.
 * NO escribe en Firestore: eso lo hace el route handler que llama a esta función,
 * para mantener el control de la transacción y las validaciones de negocio.
 */
export async function generarYSubirContratoPdf(
  input: GenerarContratoPdfInput,
): Promise<ContratoPdfResultado> {
  const { contrato, trabajador, empresa, appOrigin } = input;

  const contenidoHash     = sha256(construirPayloadCanonico(contrato));
  const codigoVerificacion = formatearCodigoVerificacion(contenidoHash);

  const verificationUrl =
    `${appOrigin.replace(/\/+$/, "")}/portal/verificar/${encodeURIComponent(contrato.id ?? "")}` +
    `?c=${encodeURIComponent(codigoVerificacion)}&t=contrato`;

  const numero = numeroDocumentoContrato(contrato);

  const elemento = React.createElement(ContratoPdfDocument, {
    contrato,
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

  const storagePath = rutaStorageContrato(contrato);
  await adminStorage()
    .file(storagePath)
    .save(buffer, {
      contentType: "application/pdf",
      metadata: {
        cacheControl: "private, max-age=0, no-store",
        metadata: {
          organizationId:    contrato.organizationId ?? "",
          trabajadorId:      contrato.trabajadorId ?? "",
          tipoContrato:      contrato.tipoContrato ?? "",
          pdfSha256:         pdfHash,
          contenidoSha256:   contenidoHash,
        },
      },
    });

  return { buffer, pdfHash, contenidoHash, codigoVerificacion, storagePath, verificationUrl };
}

/**
 * Descarga el buffer del PDF ya almacenado en Storage.
 * Sirve para streaming autenticado desde el route handler, sin URL firmada.
 */
export async function descargarPdfContrato(storagePath: string): Promise<Buffer | null> {
  const file = adminStorage().file(storagePath);
  const [existe] = await file.exists();
  if (!existe) return null;
  const [buffer] = await file.download();
  return buffer;
}
