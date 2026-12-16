import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Cliente, ClienteInput } from "@/types/crm";
import { sinUndefined } from "@/lib/utils/firestoreData";

/**
 * ClienteRepository — capa de acceso a datos para crm_clientes.
 *
 * Modelo: colección raíz plana con campo organizationId (tenancy flat).
 * Cubierta por esColeccionPlanaConTenancy() en firestore.rules.
 *
 * Reglas de acceso:
 *  - read:   cualquier miembro de la organización
 *  - create: owner o editor
 *  - update: owner o editor (archivado incluido — soft delete)
 *  - delete: no expuesto — se archiva en vez de eliminar (preserva historial)
 */
export class ClienteRepository {
  private static col = () => collection(db, "crm_clientes");

  /** Lista todos los clientes activos (no archivados) de la organización. */
  static async getClientes(orgId: string): Promise<Cliente[]> {
    try {
      const q = query(
        this.col(),
        where("organizationId", "==", orgId),
        where("archivado", "==", false),
        orderBy("creadoEn", "desc"),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Cliente);
    } catch {
      // Fallback sin orderBy si falta el índice compuesto
      const fallbackQ = query(
        this.col(),
        where("organizationId", "==", orgId),
        where("archivado", "==", false),
      );
      const snap = await getDocs(fallbackQ);
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Cliente);
      return docs.sort((a, b) => b.creadoEn - a.creadoEn);
    }
  }

  /** Crea un cliente nuevo. Genera el id en cliente. */
  static async crearCliente(
    orgId: string,
    data: ClienteInput,
  ): Promise<Cliente> {
    const id = crypto.randomUUID();
    const now = Date.now();
    const cliente: Cliente = {
      ...data,
      id,
      organizationId: orgId,
      archivado: false,
      creadoEn: now,
      actualizadoEn: now,
    };
    const docRef = doc(db, "crm_clientes", id);
    // Firestore rechaza `undefined`: los opcionales vacíos (región, dirección, notas) se omiten.
    await setDoc(docRef, sinUndefined(cliente));
    return cliente;
  }

  /** Actualiza campos editables de un cliente existente. */
  static async actualizarCliente(
    orgId: string,
    id: string,
    data: Partial<ClienteInput>,
  ): Promise<void> {
    const docRef = doc(db, "crm_clientes", id);
    await updateDoc(docRef, {
      ...data,
      organizationId: orgId, // garantiza que no se pueda mover de org
      actualizadoEn: Date.now(),
    });
  }

  /**
   * Archiva un cliente (soft delete).
   * No se elimina físicamente para preservar historial en facturas y contratos.
   */
  static async archivarCliente(orgId: string, id: string): Promise<void> {
    const docRef = doc(db, "crm_clientes", id);
    await updateDoc(docRef, {
      archivado: true,
      organizationId: orgId,
      actualizadoEn: Date.now(),
    });
  }
}
