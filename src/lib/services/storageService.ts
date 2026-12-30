import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebaseStorage";
import { compressImageForUpload } from "../utils/imageCompression";

/**
 * Extensión de un nombre de archivo, o `porDefecto` si no tiene una válida.
 * Antes `"contrato".split(".").pop()` devolvía el nombre completo como
 * extensión (quedaba guardado como `<id>.contrato`).
 */
export function extensionDeArchivo(nombre: string, porDefecto: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(nombre.trim());
  return m ? m[1].toLowerCase() : porDefecto;
}

/**
 * Sufijo único para el nombre de una subida (marca de tiempo + azar).
 * Dos subidas de la misma foto nunca caen en la misma ruta.
 */
export function sufijoUnicoDeSubida(): string {
  const azar =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 8)
      : Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  return `${Date.now().toString(36)}${azar}`;
}

/**
 * Sube una fotografía para el Parte Diario a Firebase Storage respetando
 * la estructura Multi-Tenant.
 *
 * Ruta Storage: obras/{empresaId}/{proyectoId}/parte-diario/{YYYY-MM-DD}/{fotoId}-{sufijo}.jpg
 * ({empresaId} == organizationId — mismo valor, ver storage.rules comentario v2)
 *
 * Cada subida usa un nombre ÚNICO (`{fotoId}-{sufijo}`): storage.rules solo
 * permite CREAR en esta carpeta (la evidencia no se sobrescribe), así que
 * volver a subir la misma foto a la misma ruta —segundo «Guardar borrador» o
 * un reintento de la cola offline— fallaba con `storage/unauthorized`. El
 * parte guarda la ruta que devuelve esta función, que es la del archivo nuevo.
 */
export async function uploadParteDiarioFoto(
  empresaId: string,
  proyectoId: string,
  fecha: string,
  fotoId: string,
  file: File,
): Promise<{
  ruta: string;
  bytes: number;
  ancho: number;
  alto: number;
  tomadaEn: string;
  leyenda: string;
}> {
  if (!empresaId || !proyectoId || !fecha || !fotoId) {
    throw new Error("Faltan parámetros requeridos para la subida de foto");
  }

  // 1. Comprimir imagen
  const compressedBlob = await compressImageForUpload(file, "image/jpeg");
  if (compressedBlob.type !== "image/jpeg") {
    throw new Error(
      "No se pudo comprimir la foto como JPEG; vuelve a seleccionarla.",
    );
  }

  // 2. Construir la ruta respetando storage.rules
  // obras/{empresaId}/{proyectoId}/parte-diario/{YYYY-MM-DD}/{fotoId}-{sufijo}.jpg
  const fileName = `${fotoId}-${sufijoUnicoDeSubida()}.jpg`;
  const filePath = `obras/${empresaId}/${proyectoId}/parte-diario/${fecha}/${fileName}`;

  const storageRef = ref(storage, filePath);

  // 3. Subir archivo comprimido
  const dimensiones = await new Promise<{ ancho: number; alto: number }>(
    (resolve, reject) => {
      const image = new Image();
      const objectUrl = URL.createObjectURL(compressedBlob);
      image.onload = () => {
        URL.revokeObjectURL(objectUrl);
        resolve({ ancho: image.naturalWidth, alto: image.naturalHeight });
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(
          new Error("No se pudieron leer las dimensiones de la fotografía."),
        );
      };
      image.src = objectUrl;
    },
  );
  await uploadBytes(storageRef, compressedBlob, {
    contentType: "image/jpeg",
    customMetadata: {
      originalName: file.name.slice(0, 120),
      takenAt: new Date(file.lastModified).toISOString(),
      width: String(dimensiones.ancho),
      height: String(dimensiones.alto),
    },
  });

  // 4. Obtener URL de descarga
  return {
    ruta: filePath,
    bytes: compressedBlob.size,
    ...dimensiones,
    tomadaEn: new Date(file.lastModified).toISOString(),
    leyenda: file.name,
  };
}

export async function resolverFotoParteDiario(ruta: string): Promise<string> {
  if (!ruta.startsWith("obras/") || ruta.includes("..")) {
    throw new Error("Ruta de fotografía inválida.");
  }
  return getDownloadURL(ref(storage, ruta));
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
    throw new Error(
      "Faltan parámetros requeridos para la subida de documento legal",
    );
  }

  // Extensión del archivo original (conservar para apertura correcta)
  const extension = extensionDeArchivo(file.name, "pdf");
  const fileName = `${docId}.${extension}`;
  const filePath = `legal_docs/${organizationId}/${tipo}/${fileName}`;

  const storageRef = ref(storage, filePath);
  const snapshot = await uploadBytes(storageRef, file);
  const downloadUrl = await getDownloadURL(snapshot.ref);

  return downloadUrl;
}

/** Tipos MIME aceptados para el documento de respaldo de una oferta de proveedor. */
export const TIPOS_DOCUMENTO_OFERTA = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

/** Tamaño máximo del documento de respaldo de una oferta (debe calzar con storage.rules). */
export const MAX_BYTES_DOCUMENTO_OFERTA = 10 * 1024 * 1024; // 10 MB

/**
 * Sube el documento de respaldo (PDF o imagen) de la oferta de un proveedor
 * en una Cotización — la evidencia de que el precio registrado corresponde a
 * lo que el proveedor realmente cotizó.
 *
 * Ruta Storage: cotizaciones/{organizationId}/{cotizacionId}/{proveedorId}.ext
 *
 * `proveedorId` como nombre de archivo es deterministico a propósito: si el
 * proveedor corrige su cotización, `registrarOferta` reemplaza la oferta
 * anterior (ver solicitudesApplicationService), y volver a subir el
 * documento sobrescribe el archivo anterior en vez de acumular basura.
 *
 * NO comprime: es evidencia documental, debe conservar fidelidad original.
 * Máx. 10 MB. Tipos permitidos: PDF, JPG, PNG (ver storage.rules).
 *
 * @returns URL de descarga de Firebase Storage
 */
/** Tipos MIME aceptados para un documento de cumplimiento de empresa. */
export const TIPOS_DOCUMENTO_EMPRESA = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

/** Tamaño máximo del documento de cumplimiento de empresa (debe calzar con storage.rules). */
export const MAX_BYTES_DOCUMENTO_EMPRESA = 15 * 1024 * 1024; // 15 MB

/**
 * Sube un documento de cumplimiento a nivel EMPRESA (F30-1, Reglamento
 * Interno / RIOHS, póliza de mutual, etc.) a Firebase Storage.
 *
 * Ruta Storage: documentos_empresa/{organizationId}/{tipo}.ext
 *
 * `tipo` como nombre de archivo es determinístico a propósito, mismo
 * criterio que `uploadOfertaDocumento`: volver a subir una versión más
 * reciente del mismo documento (ej. RIOHS actualizado tras la Ley Karin)
 * reemplaza la anterior en Storage en vez de acumular versiones sueltas —
 * la versión vigente es siempre la última, y el historial de auditoría de
 * "quién subió qué y cuándo" queda en Firestore (`documentos_empresa`), no
 * en archivos huérfanos de Storage.
 *
 * NO comprime: es evidencia documental legal, debe conservar fidelidad
 * original. Máx. 15 MB. Tipos permitidos: PDF, JPG, PNG (ver storage.rules).
 *
 * @returns URL de descarga de Firebase Storage
 */
export async function uploadDocumentoEmpresa(
  organizationId: string,
  tipo: string,
  file: File,
): Promise<string> {
  if (!organizationId || !tipo || !file) {
    throw new Error(
      "Faltan parámetros requeridos para la subida del documento de empresa",
    );
  }
  if (
    !TIPOS_DOCUMENTO_EMPRESA.includes(
      file.type as (typeof TIPOS_DOCUMENTO_EMPRESA)[number],
    )
  ) {
    throw new Error("Solo se aceptan documentos PDF, JPG o PNG.");
  }
  if (file.size > MAX_BYTES_DOCUMENTO_EMPRESA) {
    throw new Error("El documento supera el tamaño máximo permitido (15 MB).");
  }

  const extension = extensionDeArchivo(file.name, "pdf");
  const fileName = `${tipo}.${extension}`;
  const filePath = `documentos_empresa/${organizationId}/${fileName}`;

  const storageRef = ref(storage, filePath);
  const snapshot = await uploadBytes(storageRef, file);
  const downloadUrl = await getDownloadURL(snapshot.ref);

  return downloadUrl;
}

/**
 * Sube la foto de una observación de terreno (Punchlist) a Firebase Storage.
 *
 * Ruta Storage: obras/{organizationId}/{proyectoId}/observaciones/{observacionId}.ext
 *
 * Comprime la imagen (misma lógica que las fotos del Parte Diario) porque son
 * fotos tomadas con cámara de celular en terreno, no evidencia legal que deba
 * conservar fidelidad original.
 */
export async function uploadObservacionFoto(
  organizationId: string,
  proyectoId: string,
  observacionId: string,
  file: File,
): Promise<string> {
  if (!organizationId || !proyectoId || !observacionId || !file) {
    throw new Error(
      "Faltan parámetros requeridos para la subida de la foto de la observación",
    );
  }

  const compressedBlob = await compressImageForUpload(file);

  const extension = extensionDeArchivo(file.name, "jpg");
  const fileName = `${observacionId}.${extension}`;
  const filePath = `obras/${organizationId}/${proyectoId}/observaciones/${fileName}`;

  const storageRef = ref(storage, filePath);
  const snapshot = await uploadBytes(storageRef, compressedBlob);
  const downloadUrl = await getDownloadURL(snapshot.ref);

  return downloadUrl;
}

export async function uploadOfertaDocumento(
  organizationId: string,
  cotizacionId: string,
  proveedorId: string,
  file: File,
): Promise<string> {
  if (!organizationId || !cotizacionId || !proveedorId || !file) {
    throw new Error(
      "Faltan parámetros requeridos para la subida del documento de la oferta",
    );
  }
  if (
    !TIPOS_DOCUMENTO_OFERTA.includes(
      file.type as (typeof TIPOS_DOCUMENTO_OFERTA)[number],
    )
  ) {
    throw new Error("Solo se aceptan documentos PDF, JPG o PNG.");
  }
  if (file.size > MAX_BYTES_DOCUMENTO_OFERTA) {
    throw new Error("El documento supera el tamaño máximo permitido (10 MB).");
  }

  const extension = extensionDeArchivo(file.name, "pdf");
  const fileName = `${proveedorId}.${extension}`;
  const filePath = `cotizaciones/${organizationId}/${cotizacionId}/${fileName}`;

  const storageRef = ref(storage, filePath);
  const snapshot = await uploadBytes(storageRef, file);
  const downloadUrl = await getDownloadURL(snapshot.ref);

  return downloadUrl;
}

/**
 * Foto de la guía de despacho al recibir una OC (evidencia de la recepción).
 * Ruta: obras/{organizationId}/{proyectoId}/recepciones/{YYYY-MM-DD}/{fotoId}.jpg
 * Devuelve la RUTA (no la URL): el registro guarda la ruta y la URL se resuelve
 * al mostrarla, igual que las fotos del parte diario.
 */
export async function uploadGuiaRecepcionFoto(
  organizationId: string,
  proyectoId: string,
  fecha: string,
  fotoId: string,
  file: File,
): Promise<string> {
  if (!organizationId || !proyectoId || !fecha || !fotoId || !file) {
    throw new Error("Faltan datos para subir la foto de la guía.");
  }
  const comprimida = await compressImageForUpload(file, "image/jpeg");
  const ruta = `obras/${organizationId}/${proyectoId}/recepciones/${fecha}/${fotoId}.jpg`;
  await uploadBytes(ref(storage, ruta), comprimida, { contentType: "image/jpeg" });
  return ruta;
}
