import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export class ConfiguracionRepository {
  // NOTA: la gestión de usuarios/roles vive en OrganizacionRepository
  // (colección `organizaciones/{orgId}.members` + /api/org/invitations),
  // que es la única fuente que `usePermissions` realmente resuelve para dar
  // o quitar acceso. Antes existía aquí un CRUD paralelo sobre
  // `configuracion_usuarios` — una colección que ningún gate de permisos leía:
  // asignar un "rol" ahí no otorgaba ni quitaba acceso real. Se eliminó
  // (jul-2026) para no tener dos sistemas de roles desincronizados.

  // --- Parámetros Globales ---
  async getParametros<T = Record<string, unknown>>(
    orgId: string,
  ): Promise<(T & { id: string }) | null> {
    const q = query(
      collection(db, "configuracion_parametros"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return { id: snap.docs[0].id, ...snap.docs[0].data() } as T & { id: string };
    }
    return null;
  }

  async saveParametros<T extends object>(
    orgId: string,
    data: T,
    docId: string | null,
  ) {
    // ⚠ CORREGIDO 2026-09-16 — esto llamaba `addDoc` también cuando ya
    // existía un `docId`, creando un documento NUEVO en cada "actualización"
    // en vez de sobrescribir el existente. `getParametros` toma
    // `snap.docs[0]` de una consulta sin orden explícito: con varios
    // documentos por organización, cuál de ellos se lee de vuelta quedaba
    // en manos del orden interno del índice de Firestore, no de cuál se
    // guardó último. Ahora sí actualiza el documento existente.
    if (docId) {
      await updateDoc(doc(db, "configuracion_parametros", docId), {
        ...data,
        organizationId: orgId,
        actualizadoEn: serverTimestamp(),
      });
      return docId;
    } else {
      const docRef = await addDoc(collection(db, "configuracion_parametros"), {
        ...data,
        organizationId: orgId,
        creadoEn: serverTimestamp(),
      });
      return docRef.id;
    }
  }

  // Las integraciones (claves de terceros) ya no se leen ni escriben desde el
  // navegador: van por `/api/integraciones/config`.
}

export const configuracionRepository = new ConfiguracionRepository();
