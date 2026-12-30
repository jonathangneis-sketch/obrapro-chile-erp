/**
 * OBRAPRO CHILE — Render y almacenamiento del PDF de Liquidación de Sueldo.
 *
 * SERVER-ONLY (usa `firebase-admin` y `node:crypto`). Nunca importar desde un
 * componente "use client": arrastraría firebase-admin al bundle del navegador.
 *
 * Flujo:
 *   1. Calcula el hash del CONTENIDO (payload canónico del dominio) → es el
 *      código de verificación que se imprime en el documento.
 *   2. Renderiza el PDF UNA sola vez con @react-pdf/renderer. `renderToBuffer`
 *      corre en Node sin navegador — no requiere Puppeteer/Chromium, lo que
 *      importa en un runtime serverless (ver 18_ARCHITECTURE_RISKS: los
 *      procesos pesados dentro del request son un riesgo de timeout).
 *   3. Calcula el hash de los BYTES del archivo resultante.
 *   4. Sube a Firebase Storage con ruta determinística por liquidación:
 *      re-emitir el mismo periodo sobrescribe en vez de dejar huérfanos.
 *
 * Los dos hashes son distintos a propósito — ver la explicación en
 * `@/lib/domain/hr/liquidacionVerificacion`.
 */
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { createHash } from "node:crypto";
import { generarMatrizQR } from "@/lib/utils/qrMatrix";
import { adminStorage } from "@/lib/firebaseAdmin";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import {
  construirPayloadCanonico,
  formatearCodigoVerificacion,
} from "@/lib/domain/hr/liquidacionVerificacion";
import { LiquidacionPdfDocument } from "./generators/LiquidacionPdfDocument";

export interface DatosTrabajadorPdf {
  nombres: string;
  apellidos: string;
  rut: string;
  cargo?: string;
  proyectoNombre?: string;
  fechaIngreso?: unknown;
}

/** Membrete de la empresa (con su logo) — ver `@/lib/pdf/marca/empresaDocumento`. */
export type DatosEmpresaPdf =
  import("@/lib/pdf/marca/empresaDocumento").EmpresaDocumento;

export interface GenerarLiquidacionPdfInput {
  liquidacion: LiquidacionSueldo;
  trabajador: DatosTrabajadorPdf;
  empresa: DatosEmpresaPdf;
  /** Líquidos de periodos anteriores, del más antiguo al más reciente. */
  historico?: { periodo: string; monto: number }[];
  /** Origen público de la app, para construir el enlace de verificación del QR. */
  appOrigin: string;
}

export interface LiquidacionPdfResultado {
  buffer: Buffer;
  /** SHA-256 (hex) de los bytes del PDF. Nunca impreso dentro del propio PDF. */
  pdfHash: string;
  /** SHA-256 (hex) del payload canónico de los datos de la liquidación. */
  contenidoHash: string;
  /** Formato legible del contenidoHash, impreso en el documento. */
  codigoVerificacion: string;
  storagePath: string;
  verificationUrl: string;
  /** Huella de presentación del archivo (ver `huellaPresentacionLiquidacion`). */
  presentacionHash: string;
}

/** SHA-256 en hexadecimal de un string o buffer. */
function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/**
 * Versión del diseño del PDF. Cuando cambia, los PDF guardados con el diseño
 * anterior se rehacen la próxima vez que alguien los descarga (ver
 * `liquidacionEmisionService.obtenerPdf`).
 */
export const VERSION_FORMATO_LIQUIDACION = "2026-12-30";

/**
 * Huella de todo lo que cambia el ASPECTO del PDF sin cambiar sus cifras: la
 * versión del diseño, el membrete de la empresa (con su logo) y la firma del
 * trabajador. Si la empresa sube su logo después de emitir, la huella guardada
 * deja de coincidir y el documento se vuelve a generar con el logo.
 *
 * Las cifras NO entran aquí: esas las protege `contenidoHash`.
 */
export function huellaPresentacionLiquidacion(
  liq: Pick<LiquidacionSueldo, "firmadaEn">,
  empresa: DatosEmpresaPdf,
): string {
  return sha256(
    JSON.stringify({
      v: VERSION_FORMATO_LIQUIDACION,
      empresa: {
        nombre: empresa.nombre,
        rut: empresa.rut,
        direccion: empresa.direccion ?? null,
        comuna: empresa.comuna ?? null,
        logo: empresa.logo ? sha256(empresa.logo) : null,
      },
      firmadaEn: liq.firmadaEn ?? null,
    }),
  );
}

/** Huella de las cifras de la liquidación (la misma que se guarda al emitir). */
export function contenidoHashLiquidacion(liq: LiquidacionSueldo): string {
  return sha256(construirPayloadCanonico(liq));
}

/**
 * Identificador legible del documento: `AAAA-MM-XXXXXX`.
 *
 * NO es un folio tributario ni un correlativo del SII — la liquidación de
 * sueldo no es un DTE. Es solo una referencia estable para que el trabajador y
 * soporte puedan hablar del mismo documento.
 */
export function numeroDocumento(liq: LiquidacionSueldo): string {
  // El id es `<trabajadorId>_<periodo>`: sin quitar el período, el sufijo
  // repetía la fecha ("2026-11-202611") en vez de identificar al trabajador.
  const sufijo = liq.id
    .replace(new RegExp(`_${liq.periodo}$`), "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(-6)
    .toUpperCase();
  return `${liq.periodo}-${sufijo || "000000"}`;
}

/** Ruta determinística del PDF en Storage. */
export function rutaStorageLiquidacion(
  liq: Pick<LiquidacionSueldo, "organizationId" | "id">,
): string {
  return `organizaciones/${liq.organizationId}/liquidaciones/${liq.id}.pdf`;
}

/**
 * Genera el PDF y lo sube a Storage. NO escribe en Firestore: quién persiste
 * `pdfUrl`/`pdfHash` es el servicio de emisión, que controla la transacción y
 * las validaciones de negocio. Esta función solo produce el artefacto.
 */
export async function generarYSubirLiquidacionPdf(
  input: GenerarLiquidacionPdfInput,
): Promise<LiquidacionPdfResultado> {
  const { liquidacion: liq, trabajador, empresa, historico, appOrigin } = input;

  const contenidoHash = contenidoHashLiquidacion(liq);
  const codigoVerificacion = formatearCodigoVerificacion(contenidoHash);

  // El código viaja en la URL a propósito: la página de verificación solo
  // revela los datos del documento a quien tiene el documento en la mano (o su
  // QR). Sin el código, responde únicamente si el id existe — así el enlace no
  // se convierte en un buscador de liquidaciones ajenas por fuerza bruta de ids.
  const verificationUrl =
    `${appOrigin.replace(/\/+$/, "")}/portal/verificar/${encodeURIComponent(liq.id)}` +
    `?c=${encodeURIComponent(codigoVerificacion)}`;

  // El QR se dibuja como vectores dentro del PDF (no como imagen incrustada):
  // queda nítido a cualquier zoom y a cualquier resolución de impresora, que es
  // lo que decide si una cámara logra leerlo desde un papel.
  let qrMatriz: boolean[][] | undefined;
  try {
    qrMatriz = generarMatrizQR(verificationUrl, { nivel: "M" });
  } catch (e) {
    // No-fatal: el documento se emite igual, sin el QR gráfico. El enlace de
    // verificación va impreso en texto plano en el pie, así que la vía de
    // comprobación nunca se pierde por un fallo al dibujar el código.
    console.warn("[liquidacionPdfService] No se pudo generar el QR:", e);
  }

  const elemento = React.createElement(LiquidacionPdfDocument, {
    liquidacion: liq,
    trabajador,
    empresa,
    qrMatriz,
    verificationUrl,
    codigoVerificacion,
    historico,
    numeroDocumento: numeroDocumento(liq),
  });

  const buffer = await renderToBuffer(
    elemento as Parameters<typeof renderToBuffer>[0],
  );
  const pdfHash = sha256(buffer);

  const storagePath = rutaStorageLiquidacion(liq);
  try {
    await adminStorage()
      .file(storagePath)
      .save(buffer, {
        contentType: "application/pdf",
        // Cache privado: es un documento con datos personales; que un proxy
        // intermedio lo cachee sería una fuga.
        metadata: {
          cacheControl: "private, max-age=0, no-store",
          metadata: {
            organizationId: liq.organizationId,
            trabajadorId: liq.trabajadorId,
            periodo: liq.periodo,
            pdfSha256: pdfHash,
            contenidoSha256: contenidoHash,
          },
        },
      });
  } catch (err) {
    console.warn(
      `[liquidacionPdfService] Storage no disponible o bucket no creado (${storagePath}):`,
      err instanceof Error ? err.message : err,
    );
  }

  return {
    buffer,
    pdfHash,
    contenidoHash,
    codigoVerificacion,
    storagePath,
    verificationUrl,
    presentacionHash: huellaPresentacionLiquidacion(liq, empresa),
  };
}

/**
 * Descarga los bytes del PDF ya almacenado.
 *
 * Existe para que la ruta que sirve el archivo al trabajador
 * (`/api/portal/liquidaciones/[id]/pdf`) haga streaming autenticado en vez de
 * repartir URLs firmadas de Storage: una URL firmada es un permiso portable —
 * quien la reciba (reenvío de correo, historial del navegador, log de un
 * proxy) puede abrir la liquidación sin sesión. Sirviendo por la API, cada
 * descarga vuelve a verificar quién pide el documento.
 */
export async function descargarPdfLiquidacion(
  storagePath: string,
): Promise<Buffer | null> {
  try {
    const file = adminStorage().file(storagePath);
    const [existe] = await file.exists();
    if (!existe) return null;
    const [buffer] = await file.download();
    return buffer;
  } catch (err) {
    console.warn(
      `[liquidacionPdfService] Error al descargar de Storage (${storagePath}):`,
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}
