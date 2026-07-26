import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import {
  Subcontrato,
  AprobacionPago,
  EstadoAprobacion,
} from "@/types/subcontratos";

export class SubcontratoRepository {
  /**
   * SUBCONTRATOS
   */
  async listSubcontratos(projectId: string): Promise<Subcontrato[]> {
    const q = query(
      collection(db, "proyectos", projectId, "subcontratos"),
      orderBy("razonSocial", "asc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Subcontrato);
  }

  async listByOrganizationFlat(orgId: string): Promise<Subcontrato[]> {
    const q = query(
      collection(db, "subcontratos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Subcontrato);
  }

  async getSubcontrato(
    projectId: string,
    rut: string,
  ): Promise<Subcontrato | null> {
    const ref = doc(db, "proyectos", projectId, "subcontratos", rut);
    const snap = await getDoc(ref);
    return snap.exists()
      ? ({ id: snap.id, ...snap.data() } as Subcontrato)
      : null;
  }

  async addSubcontrato(
    projectId: string,
    rut: string,
    data: Omit<Subcontrato, "id" | "_ts">,
  ): Promise<void> {
    const ref = doc(db, "proyectos", projectId, "subcontratos", rut);
    await setDoc(ref, {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  async updateSubcontrato(
    projectId: string,
    rut: string,
    data: Partial<Omit<Subcontrato, "id" | "_ts">>,
  ): Promise<void> {
    const ref = doc(db, "proyectos", projectId, "subcontratos", rut);
    await updateDoc(ref, {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  // NOTA: además de la subcolección proyectos/{id}/subcontratos (usada por el
  // kanban de aprobación de pago con bloqueo F30-1), existe la colección
  // plana raíz "subcontratos" + organizationId, que es lo que lee
  // listByOrganizationFlat() para la vista consolidada de Abastecimiento.
  // Son dos rutas distintas — este método escribe en la plana para que lo
  // creado aquí aparezca de inmediato en esa vista. No están sincronizadas
  // entre sí; unificarlas es un cambio de arquitectura mayor, fuera de este
  // alcance.
  async addSubcontratoFlat(
    orgId: string,
    rut: string,
    data: Omit<Subcontrato, "id" | "organizationId" | "_ts">,
  ): Promise<void> {
    const ref = doc(db, "subcontratos", rut);
    await setDoc(ref, {
      ...data,
      organizationId: orgId,
      _ts: serverTimestamp(),
    });
  }

  /**
   * KANBAN DE APROBACIONES DE PAGO
   */
  async listAprobaciones(projectId: string): Promise<AprobacionPago[]> {
    const q = query(
      collection(db, "proyectos", projectId, "aprobaciones_pago"),
      orderBy("_ts", "desc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AprobacionPago);
  }

  async addAprobacion(
    projectId: string,
    data: Omit<AprobacionPago, "id" | "_ts">,
  ): Promise<string> {
    const ref = await addDoc(
      collection(db, "proyectos", projectId, "aprobaciones_pago"),
      {
        ...data,
        _ts: serverTimestamp(),
      },
    );
    return ref.id;
  }

  async updateEstadoAprobacion(
    projectId: string,
    aprobacionId: string,
    nuevoEstado: EstadoAprobacion,
    firmaData?: Record<string, Record<string, string>>,
  ): Promise<void> {
    const ref = doc(
      db,
      "proyectos",
      projectId,
      "aprobaciones_pago",
      aprobacionId,
    );

    // Hard block para Finanzas (F30-1)
    if (nuevoEstado === "vb_finanzas") {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const subId = snap.data().subcontratoId;
        const subSnap = await getDoc(
          doc(db, "proyectos", projectId, "subcontratos", subId),
        );
        if (subSnap.exists()) {
          if (!subSnap.data().tieneF30_1AlDia) {
            throw new Error(
              "ComplianceError: El subcontratista no tiene su Certificado F30-1 al día. (Responsabilidad Solidaria)",
            );
          }
        }
      }
    }

    const updatePayload: Record<string, unknown> = {
      estadoActual: nuevoEstado,
      _ts: serverTimestamp(),
    };

    if (firmaData) {
      Object.assign(updatePayload, firmaData);
    }

    await updateDoc(ref, updatePayload);
  }
}
