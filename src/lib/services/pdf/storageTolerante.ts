/**
 * Guardado y lectura de PDFs en Cloud Storage que no interrumpen el flujo.
 *
 * El documento (contrato, liquidación, finiquito…) se genera en memoria y se
 * entrega al usuario con o sin copia en Storage. Si el bucket no existe o la
 * red falla, se deja una advertencia en el log y el flujo sigue: quien emite
 * recibe el PDF y el estado queda guardado en Firestore. Lo que se deja de
 * hacer es archivar la copia, no emitir el documento.
 */
import { adminStorage } from "@/lib/firebaseAdmin";

export interface MetadatosPdf {
  [clave: string]: string;
}

/** Guarda el PDF. Devuelve `true` si quedó almacenado, `false` si no se pudo. */
export async function guardarPdfTolerante(
  storagePath: string,
  buffer: Buffer,
  metadatos: MetadatosPdf,
): Promise<boolean> {
  try {
    await adminStorage()
      .file(storagePath)
      .save(buffer, {
        contentType: "application/pdf",
        metadata: {
          // Documento con datos personales: ningún proxy debe cachearlo.
          cacheControl: "private, max-age=0, no-store",
          metadata: metadatos,
        },
      });
    return true;
  } catch (err) {
    console.warn(
      `[storageTolerante] No se pudo archivar ${storagePath} (¿bucket sin crear?):`,
      err instanceof Error ? err.message : err,
    );
    return false;
  }
}

/** Lee un PDF almacenado. `null` si no existe o Storage no está disponible. */
export async function leerPdfTolerante(storagePath: string): Promise<Buffer | null> {
  try {
    const file = adminStorage().file(storagePath);
    const [existe] = await file.exists();
    if (!existe) return null;
    const [buffer] = await file.download();
    return buffer;
  } catch (err) {
    console.warn(
      `[storageTolerante] No se pudo leer ${storagePath}:`,
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}
