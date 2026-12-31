/**
 * Archivos de un registro con firma, guardados por partes dentro de Firestore
 * (solo servidor): `sesiones_firma/{id}/archivos/{nombre}-{n}`.
 *
 * No van a Cloud Storage a propósito: el resto del sistema trata esa copia como
 * opcional (`storageTolerante.ts`) y aquí el PDF sellado ES el registro. Si no
 * se puede guardar, el cierre falla y se dice.
 */
import { adminDb } from "@/lib/firebaseAdmin";

/** `documento` es el adjunto; el sellado lleva el id del intento de cierre que lo generó. */
export type NombreArchivo = "documento" | `sellado-${string}`;

/** Un documento de Firestore admite 1 MiB; se deja margen para los nombres. */
const BYTES_POR_PARTE = 900_000;

const parte = (sesionId: string, nombre: NombreArchivo, n: number) =>
  adminDb().collection("sesiones_firma").doc(sesionId).collection("archivos").doc(`${nombre}-${n}`);

/** Guarda el archivo y devuelve en cuántas partes quedó. */
export async function guardarArchivo(sesionId: string, nombre: NombreArchivo, bytes: Buffer): Promise<number> {
  const partes = Math.ceil(bytes.length / BYTES_POR_PARTE);
  for (let n = 0; n < partes; n++) {
    const inicio = n * BYTES_POR_PARTE;
    await parte(sesionId, nombre, n).set({ n, bytes: bytes.subarray(inicio, inicio + BYTES_POR_PARTE) });
  }
  return partes;
}

/** Lee el archivo completo, o `null` si falta alguna parte. */
export async function leerArchivo(sesionId: string, nombre: NombreArchivo, partes: number): Promise<Buffer | null> {
  const snaps = await Promise.all(Array.from({ length: partes }, (_, n) => parte(sesionId, nombre, n).get()));
  const trozos: Buffer[] = [];
  for (const s of snaps) {
    const bytes = s.exists ? (s.data() as { bytes?: Uint8Array }).bytes : undefined;
    if (!bytes) return null;
    trozos.push(Buffer.from(bytes));
  }
  return partes > 0 ? Buffer.concat(trozos) : null;
}
