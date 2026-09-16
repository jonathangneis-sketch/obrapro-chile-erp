/**
 * ⚠ DEPRECADO (2026-09-16) — ver comentario en
 * `@/lib/services/mercadoPublicoService.ts`. Escribe en "oportunidades", una
 * colección huérfana que ninguna pantalla de la app lee (el pipeline real
 * escribe en "licitaciones" vía `mercadoPublicoSyncService`). Ya no lo llama
 * ningún punto de la app.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import type { OportunidadLicitacion } from "@/lib/domain/licitaciones/LicitacionTypes";

export class LicitacionRepository {
  private collectionName = "oportunidades";

  /**
   * Guarda o actualiza masivamente un lote de oportunidades en Firestore.
   * Usa el Firebase Admin SDK (server-only) vía adminDb().
   * El método batch() existe en la instancia de Firestore Admin (compat & modular).
   */
  async upsertOportunidades(oportunidades: OportunidadLicitacion[]): Promise<number> {
    if (oportunidades.length === 0) return 0;

    const db = adminDb();
    // db es una instancia de FirebaseFirestore.Firestore del Admin SDK
    // que expone .batch(), .collection() y .doc() directamente.
    const batch = db.batch();
    let count = 0;

    for (const op of oportunidades) {
      const docRef = db.collection(this.collectionName).doc(op.id);

      batch.set(docRef, {
        ...op,
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      count++;

      // Flush every 450 ops (Firestore hard limit: 500 per batch)
      if (count % 450 === 0) {
        await batch.commit();
      }
    }

    if (count % 450 !== 0) {
      await batch.commit();
    }

    return count;
  }
}

export const licitacionRepository = new LicitacionRepository();
