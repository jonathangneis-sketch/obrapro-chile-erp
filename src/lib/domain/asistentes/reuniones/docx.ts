/**
 * Texto de un .docx SIN dependencias nuevas: un .docx es un zip y el texto está
 * en `word/document.xml`; `jszip` ya es dependencia directa del proyecto.
 *
 * Defensas (el archivo lo sube un usuario):
 *  - tamaño comprimido máximo antes de abrir el zip;
 *  - tamaño DESCOMPRIMIDO declarado de `document.xml` (una «bomba» zip de pocos
 *    KB que se expande a gigas se rechaza sin descomprimirla); si el zip no
 *    declara ese tamaño, se rechaza (falla cerrado);
 *  - solo se lee `word/document.xml`: no se ejecuta ni se resuelve nada más
 *    (macros, objetos incrustados y relaciones externas se ignoran).
 *
 * Solo extrae párrafos de texto: tablas, imágenes y formato se pierden. Una
 * transcripción exportada de Teams/Word es texto corrido, que es lo que importa.
 */

import JSZip from "jszip";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";

export const MAX_BYTES_DOCX = 5 * 1024 * 1024;
export const MAX_BYTES_XML_DOCX = 12 * 1024 * 1024;

const ENTIDADES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'",
};

function decodificarXml(t: string): string {
  return t
    .replace(/&(?:amp|lt|gt|quot|apos);/g, (m) => ENTIDADES[m] ?? m)
    .replace(/&#x([0-9a-fA-F]{1,6});/g, (_, h: string) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d{1,10});/g, (_, d: string) => safeChar(Number(d)));
}

function safeChar(cp: number): string {
  if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return "";
  return String.fromCodePoint(cp);
}

/** Convierte el XML de `document.xml` en texto con un párrafo por línea. */
export function textoDeDocumentXml(xml: string): string {
  return decodificarXml(
    xml
      .replace(/<w:tab\b[^>]*\/>/g, "\t")
      .replace(/<w:(?:br|cr)\b[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extraerTextoDocx(datos: Uint8Array | ArrayBuffer): Promise<string> {
  if (datos.byteLength > MAX_BYTES_DOCX) {
    throw new ErrorAsistente("entrada_muy_grande", "El archivo .docx supera los 5 MB.");
  }
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(datos);
  } catch {
    throw new ErrorAsistente("documento_ilegible", "No se pudo leer el .docx: el archivo está dañado o no es un documento de Word.");
  }
  const entrada = zip.file("word/document.xml");
  if (!entrada) {
    throw new ErrorAsistente("documento_ilegible", "El archivo no parece un documento de Word (.docx).");
  }
  const declarado = (entrada as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;
  if (typeof declarado !== "number" || !Number.isFinite(declarado) || declarado > MAX_BYTES_XML_DOCX) {
    throw new ErrorAsistente("entrada_muy_grande", "El contenido del .docx es demasiado grande para leerlo con seguridad.");
  }
  const xml = await entrada.async("string");
  return textoDeDocumentXml(xml);
}
