import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  serverTimestamp,
  orderBy,
  limit,
  deleteDoc,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { APU, APUDetail, Resource } from "@/types/apu";
import { Presupuesto } from "@/types/presupuestos";
import { CalculationEngine } from "@/lib/engines/CalculationEngine";
import { getOrganizationId } from "./base";

const COLLECTION_NAME = "apus";
const PRESUPUESTOS_COLLECTION = "presupuestos";

export class APURepository {
  /**
   * Obtiene un APU por su ID, reconstruyendo la subcolección de detalles
   */
  async getById(id: string): Promise<APU | null> {
    const docRef = doc(db, COLLECTION_NAME, id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;

    const apuData = snap.data() as APU;

    const detallesSnap = await getDocs(
      collection(db, COLLECTION_NAME, id, "detalles"),
    );
    apuData.detalles = detallesSnap.docs.map((d) => d.data() as APUDetail);

    return apuData;
  }

  /**
   * Obtiene todos los APUs de una Organización (no trae la subcolección de detalles para ser más ligero)
   */
  async listByOrganization(organizationId: string): Promise<APU[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("organizationId", "==", organizationId),
      orderBy("actualizadoEn", "desc"),
    );
    const snap = await getDocs(q);
    // Nota: listByOrganization devuelve APUs sin cargar todos los detalles de subcolecciones
    // por rendimiento de la lista general. Si necesitan detalles, usan getById.
    return snap.docs.map(
      (d) => ({ ...d.data(), detalles: [] }) as unknown as APU,
    );
  }

  /**
   * Crea un nuevo APU separando la cabecera de la subcolección de detalles
   */
  async create(apu: APU): Promise<void> {
    const { detalles, ...cabecera } = apu;
    const batch = writeBatch(db);
    const docRef = doc(db, COLLECTION_NAME, apu.id);

    batch.set(docRef, {
      ...cabecera,
      creadoEn: serverTimestamp(),
      actualizadoEn: serverTimestamp(),
    });

    if (detalles && detalles.length > 0) {
      const detallesRef = collection(db, COLLECTION_NAME, apu.id, "detalles");
      detalles.forEach((detalle, i) => {
        const detId = detalle.id || `det_${i}`;
        batch.set(doc(detallesRef, detId), detalle);
      });
    }

    await batch.commit();
  }

  /**
   * Actualiza un APU existente
   */
  async update(id: string, updates: Partial<APU>): Promise<void> {
    const batch = writeBatch(db);
    const docRef = doc(db, COLLECTION_NAME, id);
    const { detalles, ...cabecera } = updates;

    if (Object.keys(cabecera).length > 0) {
      batch.update(docRef, {
        ...cabecera,
        actualizadoEn: serverTimestamp(),
      });
    }

    if (detalles) {
      const detallesRef = collection(db, COLLECTION_NAME, id, "detalles");
      detalles.forEach((detalle, i) => {
        const detId = detalle.id || `det_${i}`;
        batch.set(doc(detallesRef, detId), detalle); // set para sobrescribir o crear
      });
    }

    await batch.commit();
  }

  /**
   * Elimina un APU por su ID
   */
  async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  }

  /**
   * Verifica si un recurso está siendo utilizado en algún APU (via index recursosIds)
   */
  async isResourceUsed(recursoId: string): Promise<boolean> {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("recursosIds", "array-contains", recursoId),
    );
    // Limit to 1, we just need to know if ANY exists
    const snap = await getDocs(query(q, limit(1)));
    return !snap.empty;
  }

  /**
   * Obtiene el presupuesto vigente de un proyecto como documento único.
   *
   * Optimización Firestore $0: las partidas (items) viven anidadas como
   * arreglo JSON dentro del mismo documento, sin subcolección. Esta lectura
   * cuesta siempre 1 sola operación de lectura, sin importar cuántas
   * partidas tenga el presupuesto.
   */
  async getPresupuesto(proyectoId: string): Promise<Presupuesto | null> {
    const docRef = doc(db, PRESUPUESTOS_COLLECTION, proyectoId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as Presupuesto;
  }

  /**
   * Persiste el presupuesto completo (cabecera + items anidados) en un solo
   * documento — 1 sola operación de escritura.
   *
   * Reglas de integridad:
   * - El cierre financiero (IVA, GG, utilidad, imprevistos) se recalcula
   *   siempre con `CalculationEngine` antes de guardar: el motor es la única
   *   fuente de verdad, nunca se confía en totales pre-calculados desde el
   *   cliente (que pudieron quedar desactualizados u manipulados en el store).
   * - `organizationId` se resuelve server-side desde el custom claim del JWT
   *   del usuario autenticado (mismo patrón que `createDocument` en base.ts),
   *   nunca se acepta un organizationId enviado por el cliente.
   * - Se usa `writeBatch` (aunque hoy sea una sola escritura) para que una
   *   futura entrada de auditoría/historial pueda sumarse al mismo batch
   *   atómico sin refactorizar la firma del método.
   */
  async savePresupuesto(
    presupuesto: Presupuesto,
    user: User,
  ): Promise<Presupuesto> {
    if (!presupuesto.proyectoId) {
      throw new Error(
        "El presupuesto debe pertenecer a un proyecto (proyectoId requerido).",
      );
    }

    const organizationId = await getOrganizationId(user);

    const recalculado: Presupuesto = {
      ...CalculationEngine.calculateBudget(presupuesto),
      version: (presupuesto.version || 0) + 1,
      actualizadoEn: new Date().toISOString(),
    };

    const batch = writeBatch(db);
    const docRef = doc(db, PRESUPUESTOS_COLLECTION, presupuesto.proyectoId);
    batch.set(docRef, {
      ...recalculado,
      organizationId,
      _syncedAt: serverTimestamp(),
    });
    await batch.commit();

    return recalculado;
  }

  // ==========================================
  // MÉTODOS PARA MAESTRO DE RECURSOS (MATERIALES, MANO OBRA, EQUIPOS)
  // ==========================================

  async listResourcesByOrganization(
    organizationId: string,
  ): Promise<Resource[]> {
    const q = query(
      collection(db, "recursos"),
      where("organizationId", "==", organizationId),
      orderBy("actualizadoEn", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Resource);
  }

  async createResource(
    recurso: Omit<Resource, "id" | "organizationId" | "creadoEn" | "actualizadoEn">,
    organizationId: string,
  ): Promise<string> {
    const docRef = doc(collection(db, "recursos"));
    await writeBatch(db).set(docRef, {
      ...recurso,
      id: docRef.id,
      organizationId,
      creadoEn: serverTimestamp(),
      actualizadoEn: serverTimestamp()
    }).commit();
    return docRef.id;
  }

  async updateResource(
    id: string,
    updates: Partial<Resource>,
  ): Promise<void> {
    const docRef = doc(db, "recursos", id);
    await writeBatch(db).update(docRef, {
      ...updates,
      actualizadoEn: serverTimestamp()
    }).commit();
  }
}
