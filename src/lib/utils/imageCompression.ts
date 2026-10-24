import imageCompression from "browser-image-compression";

/**
 * Comprime una imagen antes de subirla a Firebase Storage.
 * Configuración: Max 1920x1080px, Calidad 80%, tamaño máximo aprox 500KB.
 *
 * @param file Archivo original desde el input o cámara
 * @returns Blob con la imagen comprimida
 */
export async function compressImageForUpload(
  file: File,
  fileType?: string,
): Promise<Blob> {
  const options = {
    maxSizeMB: 0.5, // Intenta mantener debajo de 500KB
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    initialQuality: 0.8,
    ...(fileType ? { fileType } : {}),
  };

  try {
    const compressedFile = await imageCompression(file, options);
    return compressedFile;
  } catch (error) {
    console.error("Error al comprimir imagen:", error);
    // Si falla, retornamos el archivo original por seguridad para no bloquear el flujo
    return file;
  }
}
