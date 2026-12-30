/**
 * Firebase Storage (subida y descarga de archivos desde el navegador).
 *
 * Vivía dentro de `lib/firebase.ts`. Ese módulo lo importa prácticamente todo
 * el panel, así que cada pantalla bajaba el SDK de Storage aunque nunca
 * subiera un archivo (30-dic-2026). Ahora solo lo cargan las pantallas que
 * suben o descargan: foto de perfil, documentos de obra (CDE) y fotos del
 * parte diario.
 *
 * Misma idea de instancia única que `lib/firebase.ts` (sobrevive a la recarga
 * en caliente de desarrollo).
 */
import { getStorage, connectStorageEmulator, type FirebaseStorage } from "firebase/storage";
import { firebaseApp } from "@/lib/firebase";

const globalStorage = globalThis as unknown as { __obrapro_storage__?: FirebaseStorage };

let instancia = globalStorage.__obrapro_storage__;

if (!instancia && firebaseApp) {
  try {
    instancia = getStorage(firebaseApp);
    globalStorage.__obrapro_storage__ = instancia;
    // Emuladores locales: solo con la bandera explícita y nunca en producción.
    if (process.env.NEXT_PUBLIC_USE_EMULATORS === "1" && process.env.NODE_ENV !== "production") {
      connectStorageEmulator(instancia, "127.0.0.1", 9199);
    }
  } catch (error) {
    console.warn("WARNING: No se pudo inicializar Firebase Storage.", error);
    instancia = undefined;
  }
}

/** Instancia real, o un objeto vacío sin configuración (igual que `db` y `auth`). */
export const storage = instancia || ({} as FirebaseStorage);
