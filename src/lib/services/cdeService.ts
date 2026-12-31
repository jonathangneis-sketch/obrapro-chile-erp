import { db } from "@/lib/firebase";
import { storage } from "@/lib/firebaseStorage";
import { fechaISOChile } from "@/lib/formato/fecha";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { ref, uploadBytesResumable, deleteObject } from "firebase/storage";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";

export interface CDEDocumento {
  id: string;
  folderId: string;
  nombre: string;
  tipo: string;
  fecha: string;
  estado: "Aprobado" | "Pendiente" | "Rechazado";
  tamanio: string; // Ej: "1.2 MB"
  /** Ruta del archivo en Storage. El enlace de descarga se pide a la API cada vez. */
  storagePath?: string;
  /**
   * Solo documentos antiguos: URL de descarga con token permanente. Ya no se
   * guarda ni se usa como enlace; el servidor la convierte a ruta.
   */
  storageUrl?: string;
}

export const cdeService = {
  /**
   * Sube un archivo a Storage y guarda la metadata en Firestore
   */
  async uploadDocument(
    proyectoId: string,
    folderId: string,
    file: File,
    onProgress?: (progress: number) => void,
  ): Promise<CDEDocumento> {
    if (!storage || !db) throw new Error("Firebase no inicializado");

    const docId = crypto.randomUUID();
    const filePath = `proyectos/${proyectoId}/cde/${folderId}/${docId}_${file.name}`;
    const storageRef = ref(storage, filePath);

    const uploadTask = uploadBytesResumable(storageRef, file);

    return new Promise((resolve, reject) => {
      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const progress =
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          if (onProgress) onProgress(progress);
        },
        (error) => reject(error),
        async () => {
          try {
            const tamanioMB = (file.size / (1024 * 1024)).toFixed(1);

            const metadata: CDEDocumento = {
              id: docId,
              folderId,
              nombre: file.name,
              tipo: file.type.split("/").pop()?.toUpperCase() || "FILE",
              fecha: fechaISOChile(),
              estado: "Pendiente",
              tamanio: `${tamanioMB} MB`,
              storagePath: filePath,
            };

            const firestoreRef = doc(
              db,
              `proyectos/${proyectoId}/cde_documentos`,
              docId,
            );
            await setDoc(firestoreRef, metadata);

            resolve(metadata);
          } catch (err) {
            reject(err);
          }
        },
      );
    });
  },

  /**
   * Suscribe a los documentos de una carpeta específica de un proyecto
   */
  subscribeToDocuments(
    proyectoId: string,
    folderId: string,
    callback: (docs: CDEDocumento[]) => void,
  ) {
    if (!db) return () => {};

    const q = query(
      collection(db, `proyectos/${proyectoId}/cde_documentos`),
      where("folderId", "==", folderId),
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => doc.data() as CDEDocumento);
        // Sort manually as we can't use orderBy together with inequality/where without index easily
        data.sort(
          (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime(),
        );
        callback(data);
      },
      (error) => {
        console.error("Error al suscribirse a CDE Documentos:", error);
      },
    );
  },

  /**
   * Enlace firmado de pocos minutos para abrir un documento. La API comprueba
   * la sesión y que la obra sea de la empresa de quien pide.
   */
  async enlaceDescarga(proyectoId: string, docId: string): Promise<string> {
    const res = await authFetch(
      `/api/proyectos/${encodeURIComponent(proyectoId)}/cde/${encodeURIComponent(docId)}`,
    );
    if (!res.ok) {
      throw new Error(await mensajeDeError(res, "No se pudo abrir el documento."));
    }
    const { url } = (await res.json()) as { url?: string };
    if (!url) throw new Error("No se pudo abrir el documento.");
    return url;
  },

  /**
   * Actualiza el estado (Aprobado/Rechazado/Pendiente)
   */
  async updateDocumentStatus(
    proyectoId: string,
    docId: string,
    estado: CDEDocumento["estado"],
  ) {
    if (!db) return;
    const docRef = doc(db, `proyectos/${proyectoId}/cde_documentos`, docId);
    await setDoc(docRef, { estado }, { merge: true });
  },

  /**
   * Elimina un archivo tanto de Storage como de Firestore
   */
  async deleteDocument(
    proyectoId: string,
    docId: string,
    fileName: string,
    folderId: string,
  ) {
    if (!storage || !db) return;

    // 1. Eliminar de Storage
    const filePath = `proyectos/${proyectoId}/cde/${folderId}/${docId}_${fileName}`;
    const storageRef = ref(storage, filePath);
    try {
      await deleteObject(storageRef);
    } catch (e) {
      console.warn(
        "No se pudo eliminar el archivo de Storage. Tal vez ya no existía.",
        e,
      );
    }

    // 2. Eliminar de Firestore
    const docRef = doc(db, `proyectos/${proyectoId}/cde_documentos`, docId);
    await deleteDoc(docRef);
  },
};
