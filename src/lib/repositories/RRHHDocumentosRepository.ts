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

/**
 * RRHHDocumentosRepository — capa de acceso a datos para los documentos
 * laborales de RRHH que viven en colecciones planas raíz con campo
 * organizationId (cubiertas en esColeccionPlanaConTenancy() de firestore.rules):
 * sence_capacitaciones, vacaciones, contratos_trabajo, finiquitos, trabajadores.
 *
 * Nota de arquitectura (03-07-2026): patrón de tenencia canónico del
 * proyecto = colecciones planas + organizationId (ver DATA_MODEL.md).
 * FORK 1 (trabajadores) resuelto: esquema canónico Trabajador de
 * @/types/rrhh (Modelo B) en la colección plana "trabajadores".
 * FORK 2 (liquidaciones) resuelto: canónica "liquidaciones_sueldo" vía
 * HRRepository — este repositorio ya no maneja liquidaciones.
 * Pendiente: RRHHRepository aún usa organizaciones/{orgId}/trabajadores
 * (subcolección) para la matriz de asistencia mensual — fork estructural
 * por consolidar en una fase futura.
 */

// ── Trabajadores (colección plana, solo lectura de activos desde acá) ────────

import type { Trabajador, EstadoTrabajador } from "@/types/rrhh";

export class RRHHDocumentosRepository {
  /** Lista trabajadores activos de la organización, para selects de formularios. */
  static async listTrabajadoresActivos(orgId: string): Promise<Trabajador[]> {
    const q = query(
      collection(db, "trabajadores"),
      where("organizationId", "==", orgId),
      where("estado", "==", "activo"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Trabajador);
  }

  /** Lista todos los trabajadores (para el CRUD principal de RRHH) */
  static async listTrabajadores(orgId: string): Promise<Trabajador[]> {
    const q = query(
      collection(db, "trabajadores"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Trabajador);
  }

  /** Lista trabajadores asignados a un proyecto específico */
  static async listTrabajadoresPorProyecto(
    orgId: string,
    projectId: string,
  ): Promise<Trabajador[]> {
    const q = query(
      collection(db, "trabajadores"),
      where("organizationId", "==", orgId),
      where("proyectoId", "==", projectId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Trabajador);
  }

  /** Crea un trabajador (para el CRUD) */
  static async crearTrabajador(
    orgId: string,
    data: Omit<Trabajador, "id" | "organizationId">,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "trabajadores"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  /** Actualiza un trabajador (para el CRUD) */
  static async actualizarTrabajador(
    id: string,
    data: Partial<Trabajador>,
  ): Promise<void> {
    await updateDoc(doc(db, "trabajadores", id), data);
  }

  /** Marca un trabajador como inactivo (usado al emitir un finiquito o desactivar). */
  static async marcarTrabajadorInactivo(trabajadorId: string): Promise<void> {
    await updateDoc(doc(db, "trabajadores", trabajadorId), {
      estado: "inactivo",
    });
  }

  // ── SENCE (capacitaciones OTEC, franquicia tributaria 1% planilla) ─────────

  static async listCursosSence<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "sence_capacitaciones"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  static async crearCursoSence<T extends object>(
    orgId: string,
    data: T,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "sence_capacitaciones"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  // ── Vacaciones ───────────────────────────────────────────────────────────

  static async listVacaciones<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "vacaciones"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  static async crearSolicitudVacaciones<T extends object>(
    orgId: string,
    data: T,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "vacaciones"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  static async actualizarEstadoVacaciones(
    id: string,
    estado: "Aprobado" | "Rechazado",
  ): Promise<void> {
    await updateDoc(doc(db, "vacaciones", id), { estado });
  }

  // ── Contratos de trabajo ─────────────────────────────────────────────────

  static async listContratos<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "contratos_trabajo"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  static async crearContrato<T extends object>(
    orgId: string,
    data: T,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "contratos_trabajo"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  // ── Finiquitos ───────────────────────────────────────────────────────────

  static async listFiniquitos<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "finiquitos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  /** Crea el finiquito y marca al trabajador como inactivo en una sola llamada. */
  static async crearFiniquito<T extends object>(
    orgId: string,
    trabajadorId: string,
    data: T,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "finiquitos"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    await this.marcarTrabajadorInactivo(trabajadorId);
    return docRef.id;
  }

  // ── Liquidaciones ────────────────────────────────────────────────────────
  // RESUELTO (FORK 2, 03-07-2026): la colección plana "liquidaciones" quedó
  // deprecada. La canónica es "liquidaciones_sueldo" vía HRRepository
  // (modelo LiquidacionSueldo de @/lib/domain/hr/remuneracionesTypes, id
  // determinístico trabajadorId_periodo, organizationId server-side).

  // ── Tratos y Producción (trabajo a trato/destajo por obra) ────────────────

  static async listTratos<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "rrhh_tratos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  static async crearTrato<T extends object>(
    orgId: string,
    data: T,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "rrhh_tratos"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  static async actualizarTrato(
    tratoId: string,
    data: { avanceFisico?: number; estado?: string },
  ): Promise<void> {
    await updateDoc(doc(db, "rrhh_tratos", tratoId), data);
  }
}
