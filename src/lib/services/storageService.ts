import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";
import { compressImageForUpload } from "../utils/imageCompression";

/**
 * Sube una fotografía para el Parte Diario a Firebase Storage respetando
 * la estructura Multi-Tenant.
 *
 * @param empresaId ID de la empresa (Para control de acceso)
 * @param proyectoId ID del proyecto
 * @param fecha Fecha en formato YYYY-MM-DD
 * @param fotoId ID único para la foto
 * @param file Archivo File proveniente del input (se comprimirá antes de subir)
 * @returns La URL pública (o reference de descarga) de la imagen subida
 */
export async function uploadParteDiarioFoto(
  empresaId: string,
  proyectoId: string,
  fecha: string,
  fotoId: string,
  file: File,
): Promise<string> {
  if (!empresaId || !proyectoId || !fecha || !fotoId) {
    throw new Error("Faltan parámetros requeridos para la subida de foto");
  }

  // 1. Comprimir imagen
  const compressedBlob = await compressImageForUpload(file);

  // 2. Construir la ruta respetando storage.rules
  // obras/{empresaId}/{proyectoId}/parte-diario/{YYYY-MM-DD}/{fotoId}.jpg
  const extension = file.name.split(".").pop() || "jpg";
  const fileName = `${fotoId}.${extension}`;
  const filePath = `obras/${empresaId}/${proyectoId}/parte-diario/${fecha}/${fileName}`;

  const storageRef = ref(storage, filePath);

  // 3. Subir archivo comprimido
  const snapshot = await uploadBytes(storageRef, compressedBlob);

  // 4. Obtener URL de descarga
  const downloadUrl = await getDownloadURL(snapshot.ref);

  return downloadUrl;
}
