/**
 * Archivos de Storage que el trabajador puede abrir desde el portal.
 *
 * Regla del portal: la ruta de Storage nunca sale del servidor. El navegador
 * recibe una dirección `/api/portal/...` y cada descarga vuelve a comprobar la
 * sesión y que el archivo sea del trabajador o de su empresa.
 *
 * Varios documentos antiguos guardaron la URL de descarga completa de Firebase
 * Storage en vez de la ruta. `rutaStorageDesdeUrl` la convierte a ruta SIN hacer
 * ninguna petición a esa URL (no se descarga de un host cualquiera): solo se
 * acepta un archivo del bucket propio y dentro de la carpeta de la empresa de
 * la sesión.
 */

import { NextResponse } from "next/server";
import { adminStorage } from "@/lib/firebaseAdmin";
import { cabecerasArchivo, nombreArchivoSeguro } from "./respuesta";

const TIPOS_SERVIBLES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const POR_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

/**
 * Ruta de objeto dentro del bucket a partir de lo que haya guardado el
 * documento: una ruta (`organizaciones/…`) o una URL de Firebase Storage /
 * Google Cloud Storage. Devuelve `null` si no es del bucket indicado.
 */
export function rutaStorageDesdeUrl(valor: unknown, bucket: string): string | null {
  if (typeof valor !== "string") return null;
  const t = valor.trim();
  if (!t) return null;

  if (!/^https?:\/\//i.test(t)) {
    // Ruta pelada. Nada de `..`, de barra inicial ni de rutas internas de la app.
    if (t.startsWith("/") || t.includes("..") || t.includes("\\")) return null;
    return t;
  }

  let url: URL;
  try {
    url = new URL(t);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;

  let ruta: string | null = null;
  if (url.hostname === "firebasestorage.googleapis.com") {
    // /v0/b/{bucket}/o/{ruta codificada}
    const m = /^\/v0\/b\/([^/]+)\/o\/(.+)$/.exec(url.pathname);
    if (m && m[1] === bucket) ruta = m[2];
  } else if (url.hostname === "storage.googleapis.com") {
    // /{bucket}/{ruta}
    const m = /^\/([^/]+)\/(.+)$/.exec(url.pathname);
    if (m && m[1] === bucket) ruta = m[2];
  } else if (url.hostname === `${bucket}.storage.googleapis.com`) {
    ruta = url.pathname.replace(/^\//, "");
  }
  if (!ruta) return null;

  try {
    ruta = decodeURIComponent(ruta);
  } catch {
    return null;
  }
  return ruta.includes("..") || ruta.includes("\\") ? null : ruta;
}

/**
 * ¿La ruta está en la carpeta de la empresa? Todas las carpetas de Storage del
 * proyecto con documentos de una empresa llevan su id en el segundo tramo
 * (`organizaciones/{org}/…`, `legal_docs/{org}/…`, `documentos_empresa/{org}/…`).
 */
export function rutaDeLaEmpresa(ruta: string, organizationId: string): boolean {
  const tramos = ruta.split("/");
  return tramos.length >= 3 && tramos[1] === organizationId && !tramos.some((t) => t === "" || t === "..");
}

export type ResultadoArchivo =
  | { ok: true; buffer: Buffer; contentType: string; extension: string }
  | { ok: false; motivo: "no_existe" | "tipo_no_permitido" };

/**
 * Lee un archivo del bucket. Solo se entregan PDF, JPG y PNG: es lo que aceptan
 * las reglas de Storage para estos documentos, y evita servir con el dominio del
 * portal un HTML o un SVG que alguien haya subido.
 */
export async function leerArchivo(ruta: string): Promise<ResultadoArchivo> {
  const archivo = adminStorage().file(ruta);
  const [existe] = await archivo.exists();
  if (!existe) return { ok: false, motivo: "no_existe" };

  const [metadatos] = await archivo.getMetadata();
  const extensionRuta = (/\.([A-Za-z0-9]+)$/.exec(ruta)?.[1] ?? "").toLowerCase();
  const declarado = typeof metadatos?.contentType === "string" ? metadatos.contentType.split(";")[0].trim().toLowerCase() : "";
  const contentType = TIPOS_SERVIBLES[declarado] ? declarado : (POR_EXTENSION[extensionRuta] ?? "");
  if (!contentType) return { ok: false, motivo: "tipo_no_permitido" };

  const [buffer] = await archivo.download();
  return { ok: true, buffer, contentType, extension: TIPOS_SERVIBLES[contentType] };
}

/** Respuesta estándar de un archivo leído (o el error que corresponde). */
export function respuestaArchivo(resultado: ResultadoArchivo, nombreBase: string): NextResponse {
  if (!resultado.ok) {
    return NextResponse.json(
      { error: resultado.motivo === "tipo_no_permitido" ? "Este archivo no se puede abrir desde el portal." : "Documento no encontrado." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  return new NextResponse(new Uint8Array(resultado.buffer), {
    status: 200,
    headers: cabecerasArchivo(resultado.contentType, nombreArchivoSeguro(nombreBase, resultado.extension)),
  });
}

/** Nombre del bucket propio, para validar URLs antiguas. */
export function nombreBucket(): string {
  return adminStorage().name;
}

/**
 * Ruta del archivo de un contrato o finiquito: el PDF que generó el sistema o,
 * en documentos antiguos, el archivo cuya dirección quedó guardada. Solo si está
 * en la carpeta de la empresa de la sesión.
 */
export function rutaArchivoDeDocumento(doc: object, organizationId: string): string | null {
  const d = doc as { pdfStoragePath?: unknown; documentoUrl?: unknown; urlDocumento?: unknown };
  const bucket = nombreBucket();
  for (const candidato of [d.pdfStoragePath, d.documentoUrl, d.urlDocumento]) {
    const ruta = rutaStorageDesdeUrl(candidato, bucket);
    if (ruta && rutaDeLaEmpresa(ruta, organizationId)) return ruta;
  }
  return null;
}
