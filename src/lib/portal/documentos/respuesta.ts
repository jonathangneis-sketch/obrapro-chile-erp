import { NextResponse } from "next/server";

/** Respuesta JSON de las rutas de documentos: datos personales, nunca en caché. */
export function json(cuerpo: unknown, status = 200): NextResponse {
  return NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
}

/** Nombre de archivo seguro para `Content-Disposition`. */
export function nombreArchivoSeguro(nombre: string, extension: string): string {
  const base = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
  return `${base || "documento"}.${extension}`;
}

/** Cabeceras para un documento personal: sin caché compartida y sin adivinar el tipo. */
export function cabecerasArchivo(contentType: string, nombre: string): Record<string, string> {
  return {
    "Content-Type": contentType,
    "Content-Disposition": `inline; filename="${nombre}"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  };
}

export function respuestaPdf(buffer: Buffer | Uint8Array, nombre: string): NextResponse {
  return new NextResponse(new Uint8Array(buffer), { status: 200, headers: cabecerasArchivo("application/pdf", nombre) });
}
