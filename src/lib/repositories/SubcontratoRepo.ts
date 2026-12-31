import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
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
import { sinUndefined } from "@/lib/utils/firestoreData";
import { RrhhComplianceService } from "@/lib/services/RrhhComplianceService";

/**
 * ID determinístico de un subcontrato.
 *
 * La clave natural NO es el RUT: la misma empresa puede tener contratos en
 * varias obras a la vez. La entidad real es el par (proyecto, empresa), así
 * que el id es `{projectId}__{rut}`. Usar solo el RUT hacía que el segundo
 * contrato de un subcontratista sobrescribiera al primero.
 */
export function subcontratoId(projectId: string, rut: string): string {
  return `${projectId}__${rut.replace(/[.\s]/g, "").toUpperCase()}`;
}

export class SubcontratoRepository {
  /**
   * SUBCONTRATOS — fuente única: colección plana `subcontratos`.
   *
   * ⚠ CONSOLIDACIÓN (jul-2026): antes convivían dos rutas sin sincronizar —
   * la subcolección `proyectos/{id}/subcontratos` (escrita desde Construcción)
   * y la colección plana `subcontratos` (escrita desde Abastecimiento). Un
   * subcontratista creado en una no existía para la otra: Abastecimiento,
   * Reportes y Tratos leían la plana; la vista de obra y el kanban de
   * aprobación de pago leían la subcolección. Dos escritores, cinco lectores,
   * cero sincronización.
   *
   * Ahora todo escribe y lee la plana + organizationId, que es el patrón
   * canónico del proyecto (ver DATA_MODEL.md). Las lecturas por proyecto se
   * resuelven filtrando por el campo projectId.
   *
   * MIGRACIÓN PENDIENTE: los documentos que ya existan en la subcolección
   * antigua no se leen desde aquí. Antes de producción hay que migrarlos a la
   * plana con el id determinístico de subcontratoId(). El control de F30-1 en
   * updateEstadoAprobacion sigue consultando ambas rutas a propósito, porque
   * ahí no encontrar el dato debe bloquear el pago, no dejarlo pasar.
   */
  async listSubcontratos(
    projectId: string,
    organizationId: string,
  ): Promise<Subcontrato[]> {
    // El filtro por organización es obligatorio: las reglas solo permiten
    // listar `subcontratos` cuando la consulta demuestra que todo lo que
    // devuelve es de la organización del usuario. Sin él, la pantalla de
    // subcontratos y el kanban de aprobaciones fallaban con permission-denied.
    const q = query(
      collection(db, "subcontratos"),
      where("organizationId", "==", organizationId),
      where("projectId", "==", projectId),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Subcontrato)
      .sort((a, b) => (a.razonSocial ?? "").localeCompare(b.razonSocial ?? ""));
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
    const snap = await getDoc(doc(db, "subcontratos", subcontratoId(projectId, rut)));
    return snap.exists()
      ? ({ id: snap.id, ...snap.data() } as Subcontrato)
      : null;
  }

  async addSubcontrato(
    projectId: string,
    rut: string,
    data: Omit<Subcontrato, "id" | "_ts">,
  ): Promise<void> {
    const ref = doc(db, "subcontratos", subcontratoId(projectId, rut));
    // El id es (proyecto, RUT): un `setDoc` ciego sobrescribía en silencio el
    // contrato existente de esa empresa en la obra (monto, retención y F30).
    const existente = await getDoc(ref);
    if (existente.exists()) {
      throw new Error(
        "Ya existe un subcontrato de esta empresa en el proyecto. Edita el existente en lugar de crear otro.",
      );
    }
    // `sinUndefined`: Firestore rechaza campos `undefined` (p. ej. un
    // `vencimientoF30` vacío hacía fallar TODO el alta).
    await setDoc(
      ref,
      sinUndefined({
        ...data,
        rut: rut.replace(/[.\s]/g, "").toUpperCase(),
        projectId,
        _ts: serverTimestamp(),
      }),
    );
  }

  async updateSubcontrato(
    projectId: string,
    rut: string,
    data: Partial<Omit<Subcontrato, "id" | "_ts">>,
  ): Promise<void> {
    const ref = doc(db, "subcontratos", subcontratoId(projectId, rut));
    await updateDoc(ref, sinUndefined({ ...data, _ts: serverTimestamp() }));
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

      // Se consultan todas las formas posibles del id a propósito: el
      // subcontratoId guardado en la aprobación puede ser un RUT suelto
      // (formato antiguo) o el id determinístico proyecto__rut. Aquí no
      // encontrar el dato debe BLOQUEAR el pago, así que se prefiere buscar
      // de más antes que dejar pasar un F30-1 sin verificar.
      const [subCompuesto, subPlano, subLegacy] = await Promise.all([
        getDoc(doc(db, "subcontratos", subcontratoId(projectId, subId))),
        getDoc(doc(db, "subcontratos", subId)),
        getDoc(doc(db, "proyectos", projectId, "subcontratos", subId)),
      ]);
      const encontrado = [subCompuesto, subPlano, subLegacy].find((s) =>
        s.exists(),
      );
      const subData = encontrado ? encontrado.data() : null;

      if (!subData) {
        throw new Error(
          "ComplianceError: No se encontró la ficha del subcontratista, por lo que no se puede verificar su Certificado F30-1. Regístralo antes de aprobar el pago.",
        );
      }
      if (subData.tieneF30_1AlDia !== true) {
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

  /**
   * Aprueba un estado de pago verificando antes cumplimiento normativo del subcontratista.
   */
  async approvePago(
    projectId: string,
    subcontratoId: string,
    pagoData: Partial<AprobacionPago> & { id: string }
  ): Promise<void> {
    const subSnap = await getDoc(doc(db, "subcontratos", subcontratoId));
    if (!subSnap.exists()) {
      throw new Error("ComplianceError: Subcontratista no encontrado.");
    }
    
    const subcontrato = subSnap.data() as Subcontrato;
    
    // Validación legal
    RrhhComplianceService.checkSubcontractorCompliance(
      projectId,
      subcontrato as unknown as Parameters<
        typeof RrhhComplianceService.checkSubcontractorCompliance
      >[1],
    );

    // Guardado de la aprobación
    const pagoRef = doc(db, "proyectos", projectId, "aprobaciones_pago", pagoData.id);
    await updateDoc(pagoRef, {
      ...pagoData,
      estado: "aprobado",
      fechaAprobacion: new Date().toISOString()
    });
  }
}
