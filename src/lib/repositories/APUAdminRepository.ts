/**
 * OBRAPRO CHILE — Acceso a APUs con Admin SDK.
 *
 * SERVER-ONLY. Nunca importar desde un componente "use client": arrastra
 * `firebase-admin`, que no puede empaquetarse para el navegador.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────
 * `APURepository` usa el SDK de CLIENTE. En un route handler no hay sesión
 * de Firebase Auth en ese SDK (`auth.currentUser` no existe en el servidor),
 * así que toda lectura/escritura sale sin autenticar y las Firestore Rules la
 * rechazan: `/api/apus` devolvía error 500 en el listado y en el detalle.
 *
 * ── Multi-tenancy ───────────────────────────────────────────────────────
 * El Admin SDK SALTA las Firestore Rules. Por eso todos los métodos reciben
 * `organizationId` (resuelto por el route handler desde el token verificado,
 * nunca del body) y lo validan contra el documento antes de leer o mutar.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import type { APU, APUDetail } from "@/types/apu";

const COL = "apus";

/** Convierte Timestamps de Firestore a ISO para que el JSON sea serializable. */
function serializar<T>(valor: T): T {
  if (valor === null || typeof valor !== "object") return valor;
  if (Array.isArray(valor)) return valor.map(serializar) as unknown as T;
  const maybeTs = valor as unknown as { toDate?: () => Date };
  if (typeof maybeTs.toDate === "function") {
    return maybeTs.toDate().toISOString() as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
    out[k] = serializar(v);
  }
  return out as T;
}

class APUAdminRepositoryImpl {
  /** Lista los APUs de la organización (sin subcolección de detalles). */
  async listByOrganization(organizationId: string): Promise<APU[]> {
    const snap = await adminDb()
      .collection(COL)
      .where("organizationId", "==", organizationId)
      .get();
    const apus = snap.docs.map(
      (d) => ({ ...serializar(d.data()), detalles: [] }) as unknown as APU,
    );
    // Orden en memoria: evita exigir un índice compuesto (organizationId +
    // actualizadoEn) y tolera documentos antiguos sin ese campo.
    return apus.sort((a, b) =>
      String((b as { actualizadoEn?: unknown }).actualizadoEn ?? "").localeCompare(
        String((a as { actualizadoEn?: unknown }).actualizadoEn ?? ""),
      ),
    );
  }

  /**
   * Devuelve el APU con sus detalles, o `null` si no existe o pertenece a
   * otra organización (no se distingue: no se filtra que el id exista).
   */
  async getById(organizationId: string, id: string): Promise<APU | null> {
    const ref = adminDb().collection(COL).doc(id);
    const snap = await ref.get();
    if (!snap.exists) return null;
    const data = snap.data() as { organizationId?: string };
    if (data.organizationId !== organizationId) return null;
    const detallesSnap = await ref.collection("detalles").get();
    const apu = serializar(snap.data()) as unknown as APU;
    apu.detalles = detallesSnap.docs.map(
      (d) => serializar(d.data()) as unknown as APUDetail,
    );
    return apu;
  }

  /** Elimina el APU y su subcolección de detalles (Firestore no la borra sola). */
  async delete(organizationId: string, id: string): Promise<boolean> {
    const db = adminDb();
    const ref = db.collection(COL).doc(id);
    const snap = await ref.get();
    if (!snap.exists) return false;
    if ((snap.data() as { organizationId?: string }).organizationId !== organizationId) {
      return false;
    }
    const detalles = await ref.collection("detalles").get();
    const batch = db.batch();
    detalles.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(ref);
    await batch.commit();
    return true;
  }

  /** ¿Algún APU de la organización usa este recurso? (índice `recursosIds`). */
  async isResourceUsed(organizationId: string, recursoId: string): Promise<boolean> {
    const snap = await adminDb()
      .collection(COL)
      .where("organizationId", "==", organizationId)
      .where("recursosIds", "array-contains", recursoId)
      .limit(1)
      .get();
    return !snap.empty;
  }
}

export const apuAdminRepository = new APUAdminRepositoryImpl();
export { APUAdminRepositoryImpl as APUAdminRepository };
