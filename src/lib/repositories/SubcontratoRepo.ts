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

    // Hard block para Finanzas (F30-1) — Ley 20.123, responsabilidad solidaria.
    //
    // ⚠ FIX (jul-2026): este bloqueo fallaba ABIERTO. Si el subcontratista no
    // se encontraba en proyectos/{id}/subcontratos, el `if (subSnap.exists())`
    // simplemente no entraba y el pago se aprobaba sin validar nada — con
    // apariencia de que el control funcionaba. Peor aún: el alta desde la UI
    // de Abastecimiento escribe en la colección plana `subcontratos`, no en la
    // subcolección, así que TODO subcontratista creado por pantalla era
    // invisible para este control.
    //
    // Ahora: se buscan ambas rutas y, si no se puede verificar, se BLOQUEA
    // (fail-closed). Un control legal que no puede comprobar el dato debe
    // detener el pago, no dejarlo pasar.
    if (nuevoEstado === "vb_finanzas") {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        throw new Error(
          "ComplianceError: No se encontró la solicitud de aprobación de pago.",
        );
      }
      const subId = snap.data().subcontratoId;
      if (!subId) {
        throw new Error(
          "ComplianceError: La aprobación no tiene subcontratista asociado — no se puede verificar el F30-1.",
        );
      }

      // Ruta histórica (subcolección por proyecto) y ruta plana (alta por UI).
      const [subProyecto, subPlano] = await Promise.all([
        getDoc(doc(db, "proyectos", projectId, "subcontratos", subId)),
        getDoc(doc(db, "subcontratos", subId)),
      ]);
      const subData = subProyecto.exists()
        ? subProyecto.data()
        : subPlano.exists()
          ? subPlano.data()
          : null;

      if (!subData) {
        throw new Error(
          "ComplianceError: No se encontró la ficha del subcontratista, por lo que no se puede verificar su Certificado F30-1. Regístralo antes de aprobar el pago.",
        );
      }
      if (!subData.tieneF30_1AlDia) {
        throw new Error(
          "ComplianceError: El subcontratista no tiene su Certificado F30-1 al día. (Responsabilidad Solidaria)",
        );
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
