import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";
import { compressImageForUpload } from "../utils/imageCompression";

/**
 * Sube una fotografía para el Parte Diario a Firebase Storage respetando
 * la estructura Multi-Tenant.
 *
 * Ruta Storage: obras/{empresaId}/{proyectoId}/parte-diario/{YYYY-MM-DD}/{fotoId}.ext
 * ({empresaId} == organizationId — mismo valor, ver storage.rules comentario v2)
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

/**
 * Sube un documento legal (PDF, Word, Excel, imagen escaneada) a Firebase Storage.
 *
 * Ruta Storage: legal_docs/{organizationId}/{tipo}/{docId}.ext
 *
 * - `tipo`: subcarpeta semántica — "garantias" | "contratos" | "permisos_dom" |
 *   "recepciones" | "expediente" | "ito" | "auditorias" | "juicios"
 * - `docId`: ID del documento en Firestore (se usa como nombre de archivo para
 *   que la ruta sea determinística — re-subir el mismo docId sobrescribe).
 * - NO comprime: los documentos legales deben conservar su fidelidad original.
 * - Máx. 20 MB (ajustable en storage.rules).
 *
 * @returns URL de descarga firmada de Firebase Storage
 */
export async function uploadLegalDoc(
  organizationId: string,
  tipo: string,
  docId: string,
  file: File,
): Promise<string> {
  if (!organizationId || !tipo || !docId || !file) {
    throw new Error("Faltan parámetros requeridos para la subida de documento legal");
  }

  // Extensión del archivo original (conservar para apertura correcta)
  const extension = file.name.split(".").pop()?.toLowerCase() || "pdf";
  const fileName = `${docId}.${extension}`;
  const filePath = `legal_docs/${organizationId}/${tipo}/${fileName}`;

  const storageRef = ref(storage, filePath);
  const snapshot = await uploadBytes(storageRef, file);
  const downloadUrl = await getDownloadURL(snapshot.ref);

  return downloadUrl;
}
