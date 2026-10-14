/**
 * ObraPro Chile — Repositorio del Cerebro del expediente (SOLO SERVIDOR).
 *
 * Toda la persistencia del asistente pasa por aquí (Admin SDK):
 *   proyectos/{pid}/asistente_expediente_docs/{docId}              metadatos
 *   proyectos/{pid}/asistente_expediente_docs/{docId}/paginas/{n}  texto por página
 *   proyectos/{pid}/asistente_expediente_chats/{uid}               conversación
 *   proyectos/{pid}/asistente_expediente_cache/{clave}             caché de respuestas
 *   Storage: proyectos/{pid}/asistente_expediente/{docId}.pdf      archivo original
 * Las reglas de Firestore y de Storage cierran toda escritura de cliente en
 * estas rutas (`asistente_*` y el Storage por defecto): solo escribe este código.
 *
 * `RepositorioExpediente` es la interfaz que usa el servicio; los tests inyectan
 * una versión en memoria. `adminDb`/`adminStorage` se cargan de forma perezosa
 * porque `firebaseAdmin` valida variables de entorno al importarse.
 */

import type {
  ChatExpediente,
  ComparacionExpediente,
  DocumentoExpediente,
  PaginaExpediente,
  RespuestaExpediente,
} from "@/lib/domain/asistentes/expediente/tipos";

export interface EntradaCache {
  modo: "pregunta" | "comparar";
  resultado: RespuestaExpediente | ComparacionExpediente;
  modelo: string | null;
  versionPrompt: string;
  creadoEn: string;
  /** ISO 8601; pasada esta fecha la entrada no se usa. */
  expiraEn: string;
}

export interface RepositorioExpediente {
  listarDocumentos(proyectoId: string): Promise<DocumentoExpediente[]>;
  obtenerDocumento(proyectoId: string, docId: string): Promise<DocumentoExpediente | null>;
  guardarDocumento(proyectoId: string, doc: DocumentoExpediente): Promise<void>;
  actualizarDocumento(
    proyectoId: string,
    docId: string,
    parcial: Partial<Pick<DocumentoExpediente, "vigente">>,
  ): Promise<void>;
  /** Borra el documento Y sus páginas. */
  eliminarDocumento(proyectoId: string, docId: string): Promise<void>;

  guardarPaginas(proyectoId: string, docId: string, paginas: readonly PaginaExpediente[]): Promise<void>;
  eliminarPaginas(proyectoId: string, docId: string): Promise<void>;
  leerPaginas(proyectoId: string, docId: string): Promise<PaginaExpediente[]>;
  leerPagina(proyectoId: string, docId: string, pagina: number): Promise<PaginaExpediente | null>;

  guardarArchivo(ruta: string, bytes: Uint8Array, contentType: string): Promise<void>;
  leerArchivo(ruta: string): Promise<Uint8Array | null>;
  eliminarArchivo(ruta: string): Promise<void>;

  leerChat(proyectoId: string, uid: string): Promise<ChatExpediente | null>;
  guardarChat(proyectoId: string, chat: ChatExpediente): Promise<void>;
  eliminarChat(proyectoId: string, uid: string): Promise<void>;

  leerCache(proyectoId: string, clave: string): Promise<EntradaCache | null>;
  guardarCache(proyectoId: string, clave: string, entrada: EntradaCache): Promise<void>;
}

export const COLECCION_DOCS = "asistente_expediente_docs";
export const COLECCION_CHATS = "asistente_expediente_chats";
export const COLECCION_CACHE = "asistente_expediente_cache";

/** Ruta del PDF original en Storage. */
export function rutaArchivo(proyectoId: string, docId: string): string {
  return `proyectos/${proyectoId}/asistente_expediente/${docId}.pdf`;
}

/** Firestore rechaza `undefined`: se pasa por JSON para quitarlos. */
function limpio<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

const LOTE = 400;

async function db() {
  const { adminDb } = await import("@/lib/firebaseAdmin");
  return adminDb();
}
async function bucket() {
  const { adminStorage } = await import("@/lib/firebaseAdmin");
  return adminStorage();
}

export function crearRepositorioExpedienteAdmin(): RepositorioExpediente {
  const docs = async (pid: string) => (await db()).collection("proyectos").doc(pid).collection(COLECCION_DOCS);

  async function borrarPaginas(pid: string, docId: string) {
    const base = (await docs(pid)).doc(docId).collection("paginas");
    const refs = await base.listDocuments();
    const firestore = await db();
    for (let i = 0; i < refs.length; i += LOTE) {
      const batch = firestore.batch();
      for (const r of refs.slice(i, i + LOTE)) batch.delete(r);
      await batch.commit();
    }
  }

  return {
    async listarDocumentos(pid) {
      const snap = await (await docs(pid)).get();
      return snap.docs.map((d) => d.data() as DocumentoExpediente);
    },

    async obtenerDocumento(pid, docId) {
      const snap = await (await docs(pid)).doc(docId).get();
      return snap.exists ? (snap.data() as DocumentoExpediente) : null;
    },

    async guardarDocumento(pid, doc) {
      await (await docs(pid)).doc(doc.id).set(limpio(doc));
    },

    async actualizarDocumento(pid, docId, parcial) {
      await (await docs(pid)).doc(docId).update(limpio(parcial));
    },

    async eliminarDocumento(pid, docId) {
      await borrarPaginas(pid, docId);
      await (await docs(pid)).doc(docId).delete();
    },

    async guardarPaginas(pid, docId, paginas) {
      const base = (await docs(pid)).doc(docId).collection("paginas");
      const firestore = await db();
      for (let i = 0; i < paginas.length; i += LOTE) {
        const batch = firestore.batch();
        for (const p of paginas.slice(i, i + LOTE)) batch.set(base.doc(String(p.pagina)), limpio(p));
        await batch.commit();
      }
    },

    eliminarPaginas: borrarPaginas,

    async leerPaginas(pid, docId) {
      const snap = await (await docs(pid)).doc(docId).collection("paginas").get();
      return snap.docs.map((d) => d.data() as PaginaExpediente).sort((a, b) => a.pagina - b.pagina);
    },

    async leerPagina(pid, docId, pagina) {
      const snap = await (await docs(pid)).doc(docId).collection("paginas").doc(String(pagina)).get();
      return snap.exists ? (snap.data() as PaginaExpediente) : null;
    },

    async guardarArchivo(ruta, bytes, contentType) {
      await (await bucket()).file(ruta).save(Buffer.from(bytes), { contentType, resumable: false });
    },

    async leerArchivo(ruta) {
      const file = (await bucket()).file(ruta);
      const [existe] = await file.exists();
      if (!existe) return null;
      const [buf] = await file.download();
      return new Uint8Array(buf);
    },

    async eliminarArchivo(ruta) {
      await (await bucket()).file(ruta).delete({ ignoreNotFound: true });
    },

    async leerChat(pid, uid) {
      const snap = await (await db()).collection("proyectos").doc(pid).collection(COLECCION_CHATS).doc(uid).get();
      return snap.exists ? (snap.data() as ChatExpediente) : null;
    },

    async guardarChat(pid, chat) {
      await (await db()).collection("proyectos").doc(pid).collection(COLECCION_CHATS).doc(chat.id).set(limpio(chat));
    },

    async eliminarChat(pid, uid) {
      await (await db()).collection("proyectos").doc(pid).collection(COLECCION_CHATS).doc(uid).delete();
    },

    async leerCache(pid, clave) {
      const snap = await (await db()).collection("proyectos").doc(pid).collection(COLECCION_CACHE).doc(clave).get();
      return snap.exists ? (snap.data() as EntradaCache) : null;
    },

    async guardarCache(pid, clave, entrada) {
      await (await db())
        .collection("proyectos")
        .doc(pid)
        .collection(COLECCION_CACHE)
        .doc(clave)
        // `expiraTtl` (Timestamp) permite activar una política TTL de Firestore
        // sobre este campo para que la caché se limpie sola.
        .set({ ...limpio(entrada), expiraTtl: new Date(entrada.expiraEn) });
    },
  };
}
