/**
 * OBRAPRO CHILE — Maestro de recursos (materiales, mano de obra, equipos)
 * con Admin SDK.
 *
 * SERVER-ONLY. Ver `APUAdminRepository` para el porqué: `ResourceRepository`
 * usa el SDK de cliente y desde un route handler (`/api/resources`) no tiene
 * sesión, así que las Firestore Rules lo rechazan.
 *
 * Mantiene la ruta vigente `organizaciones/{orgId}/recursos` (ver la nota de
 * deuda estructural en `ResourceRepository`: no cambiar sin backfill).
 * El aislamiento por organización está en la propia ruta, y `organizationId`
 * lo resuelve siempre el route handler desde el token verificado.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { Resource } from "@/types/apu";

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

const ruta = (organizationId: string) => `organizaciones/${organizationId}/recursos`;

export class ResourceAdminRepository {
  private async listar(
    organizationId: string,
    activo: boolean,
    limitCount: number,
  ): Promise<Resource[]> {
    const snap = await adminDb()
      .collection(ruta(organizationId))
      .where("activo", "==", activo)
      .get();
    const items = snap.docs.map((d) => serializar(d.data()) as unknown as Resource);
    // Orden en memoria (evita índice compuesto activo + actualizadoEn).
    items.sort((a, b) =>
      String(b.actualizadoEn ?? "").localeCompare(String(a.actualizadoEn ?? "")),
    );
    return items.slice(0, limitCount);
  }

  listActiveByOrganization(organizationId: string, limitCount = 100): Promise<Resource[]> {
    return this.listar(organizationId, true, limitCount);
  }

  listInactiveByOrganization(organizationId: string, limitCount = 100): Promise<Resource[]> {
    return this.listar(organizationId, false, limitCount);
  }

  async getById(organizationId: string, id: string): Promise<Resource | null> {
    const snap = await adminDb().collection(ruta(organizationId)).doc(id).get();
    if (!snap.exists) return null;
    return serializar(snap.data()) as unknown as Resource;
  }

  async create(resource: Resource): Promise<void> {
    await adminDb()
      .collection(ruta(resource.organizationId))
      .doc(resource.id)
      .set({ ...resource, actualizadoEn: FieldValue.serverTimestamp() });
  }

  async update(organizationId: string, id: string, updates: Partial<Resource>): Promise<void> {
    await adminDb()
      .collection(ruta(organizationId))
      .doc(id)
      .update({ ...updates, actualizadoEn: FieldValue.serverTimestamp() });
  }

  /** Código secuencial por categoría, transaccional (sin condiciones de carrera). */
  async getNextCode(organizationId: string, categoria: string): Promise<string> {
    const db = adminDb();
    const counterRef = db.doc(`organizaciones/${organizationId}/counters/resources`);

    let field = "subcontratos";
    let prefix = "SUB";
    if (categoria === "MATERIAL") {
      field = "materiales";
      prefix = "MAT";
    } else if (categoria === "MANO_OBRA") {
      field = "manoObra";
      prefix = "MO";
    } else if (categoria === "EQUIPO") {
      field = "equipos";
      prefix = "EQ";
    }

    const next = await db.runTransaction(async (tx) => {
      const snap = await tx.get(counterRef);
      const actual = snap.exists ? ((snap.data()?.[field] as number | undefined) ?? 0) : 0;
      const siguiente = actual + 1;
      tx.set(counterRef, { [field]: siguiente }, { merge: true });
      return siguiente;
    });

    return `${prefix}-${String(next).padStart(4, "0")}`;
  }
}
