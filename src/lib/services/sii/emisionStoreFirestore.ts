/**
 * OBRAPRO CHILE — `EmisionStore` sobre Firestore (Admin SDK). SERVER-ONLY.
 *
 * El Admin SDK salta las Firestore Rules: el `organizationId` de cada documento
 * se valida en el orquestador (`emisionDte.ts`) contra el del token verificado.
 *
 * Los archivos del DTE (PDF/XML en base64) se guardan en una SUBCOLECCIÓN del
 * documento (`{coleccion}/{id}/dte_archivos/emision`) a la que las reglas de
 * Firestore no dan acceso a ningún cliente (no hay `match` para ella): solo el
 * servidor los lee y se sirven por una ruta autenticada.
 */

import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type {
  ArchivosDTE,
  ColeccionDte,
  EmisionStore,
  ResultadoTransaccion,
} from "./emisionDte";

type Doc = Record<string, unknown>;

export function crearEmisionStoreFirestore(): EmisionStore {
  const db = adminDb();
  const ref = (col: ColeccionDte, id: string) => db.collection(col).doc(id);

  return {
    async leer(col, id) {
      const s = await ref(col, id).get();
      return s.exists ? ((s.data() as Doc) ?? null) : null;
    },

    async transaccion<T>(
      col: ColeccionDte,
      id: string,
      fn: (actual: Doc | null) => ResultadoTransaccion<T>,
    ): Promise<T> {
      return db.runTransaction(async (tx) => {
        const r = ref(col, id);
        const s = await tx.get(r);
        const { escribir, resultado } = fn(s.exists ? ((s.data() as Doc) ?? null) : null);
        if (escribir?.modo === "crear") {
          tx.create(r, { ...escribir.datos, creadoEn: FieldValue.serverTimestamp() });
        } else if (escribir?.modo === "merge") {
          tx.set(r, { ...escribir.datos, actualizadoEn: FieldValue.serverTimestamp() }, { merge: true });
        }
        return resultado;
      });
    },

    async actualizar(col, id, parche) {
      await ref(col, id).set({ ...parche, actualizadoEn: FieldValue.serverTimestamp() }, { merge: true });
    },

    async eliminar(col, id) {
      await ref(col, id).delete();
    },

    async guardarArchivos(col, id, archivos: ArchivosDTE) {
      await ref(col, id)
        .collection("dte_archivos")
        .doc("emision")
        .set({ ...archivos, guardadoEn: FieldValue.serverTimestamp() }, { merge: true });
    },

    async leerArchivos(col, id) {
      const s = await ref(col, id).collection("dte_archivos").doc("emision").get();
      return s.exists ? ((s.data() as ArchivosDTE) ?? null) : null;
    },

    async leerPerfil(organizationId) {
      const s = await db.collection("organizaciones").doc(organizationId).get();
      return s.exists ? ((s.data() as Doc) ?? null) : null;
    },
  };
}
