/**
 * Lectura de los archivos de transcripción que sube la persona.
 *
 * Soportado: .txt, .vtt, .srt y .docx (este último con `jszip`, ya instalado).
 * NO soportado: audio y video — no hay transcripción de audio; el mensaje de
 * error lo dice con todas las letras para que nadie suba un .mp3 esperando
 * que "el asistente lo escuche".
 */
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { extraerTextoDocx } from "@/lib/domain/asistentes/reuniones/docx";
import type { FormatoTranscripcion } from "@/lib/domain/asistentes/reuniones/tipos";

export const MAX_BYTES_TEXTO = 2 * 1024 * 1024;

const EXTENSIONES_TEXTO = ["txt", "vtt", "srt"] as const;
const EXTENSIONES_AUDIO_VIDEO = ["mp3", "wav", "m4a", "aac", "ogg", "flac", "mp4", "mov", "mkv", "webm", "avi"];

/** Decodifica texto: respeta BOM de UTF-16, intenta UTF-8 estricto y cae a Windows-1252 (exportaciones antiguas). */
export function decodificarTexto(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export async function leerArchivoTranscripcion(
  nombre: string,
  bytes: Uint8Array,
): Promise<{ texto: string; formato: FormatoTranscripcion }> {
  const ext = nombre.toLowerCase().split(".").pop() ?? "";
  if (EXTENSIONES_AUDIO_VIDEO.includes(ext)) {
    throw new ErrorAsistente(
      "solicitud_invalida",
      "El asistente todavía no transcribe audio ni video. Sube la transcripción como .txt, .vtt, .srt o .docx, o pega el texto.",
    );
  }
  if (ext === "docx") {
    return { texto: await extraerTextoDocx(bytes), formato: "docx" };
  }
  if ((EXTENSIONES_TEXTO as readonly string[]).includes(ext)) {
    if (bytes.byteLength > MAX_BYTES_TEXTO) {
      throw new ErrorAsistente("entrada_muy_grande", "El archivo supera los 2 MB. Divide la transcripción en partes.");
    }
    return { texto: decodificarTexto(bytes), formato: ext as FormatoTranscripcion };
  }
  throw new ErrorAsistente(
    "solicitud_invalida",
    "Formato no soportado. Sube un archivo .txt, .vtt, .srt o .docx, o pega el texto de la transcripción.",
  );
}
