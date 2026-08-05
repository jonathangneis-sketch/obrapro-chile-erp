/**
 * ESTUDIOS MVP — PRESUPUESTO SERVICE v2
 *
 * PRINCIPIOS:
 * 1. Validar antes de persistir. Nunca escribir a Firestore datos no validados.
 * 2. Los errores de auditoría son críticos: nunca fallar silenciosamente.
 * 3. El historial de versiones es recuperable: incluye versión, autor y razón.
 */

import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  doc,
  getDocs,
  query,
  where,
  serverTimestamp,
  orderBy,
  limit,
  writeBatch,
} from "firebase/firestore";
import {
  Presupuesto,
  PresupuestoItem,
  AuditLogEntry,
  Resource,
} from "@/types/presupuestos";
import { CalculationEngine } from "@/lib/engines/CalculationEngine";

const COLLECTIONS = {
  PRESUPUESTOS: "presupuestos", // legacy, por eliminar en refactor posterior
  HISTORIAL: "presupuestos_historial",
  AUDIT_LOGS: "audit_logs",
};
import { estadoHerramientaService } from "./estadoHerramientaService";

export const presupuestoService = {
  /**
   * Persiste un presupuesto con validación previa y registro de auditoría.
   * Guarda la cabecera en estadoHerramientaService y las partidas como subcolección masiva.
   */
  async savePresupuesto(
    presupuesto: Presupuesto,
    userId: string,
    razon: string,
    specialtyData?: {
      electrico?: unknown;
      gas?: unknown;
      termico?: unknown;
      geometrico?: unknown;
    },
  ): Promise<{ id: string; version: number; hash: string }> {
    try {
      // 1. Validación Técnica y Cálculo de Totales (Motor)
      const validado = CalculationEngine.calculateBudget(presupuesto);
      const nextVersion = (presupuesto.version || 0) + 1;
      const budgetId = presupuesto.id || crypto.randomUUID();
      const proyectoId = presupuesto.proyectoId;

      if (!proyectoId)
        throw new Error("El presupuesto debe pertenecer a un proyecto");

      // 2. Separar partidas de la cabecera
      const { items, ...cabecera } = validado;
      cabecera.id = budgetId;
      cabecera.version = nextVersion;

      // 3. Guardar cabecera usando estadoHerramientaService
      // Esto genera auditoría y versionado base.
      const estado = await estadoHerramientaService.guardar(
        proyectoId,
        "presupuesto",
        cabecera as unknown,
        razon,
      );

      // 4. Guardar partidas masivas como documentos en subcolección
      const batch = writeBatch(db);
      const partidasRef = collection(
        db,
        "proyectos",
        proyectoId,
        "herramientas",
        "presupuesto",
        "partidas",
      );

      // Borrar partidas anteriores podría ser necesario en un sistema real (o soft-delete),
      // pero por ahora sobrescribimos las que tengan ID, y creamos nuevas para las que no.
      items.forEach((item, index) => {
        // En un caso real el item debería tener un ID, si no tiene, le damos uno basado en el índice o crypto
        const partidaId = (item as { id?: string }).id || `partida_${index}`;
        const docRef = doc(partidasRef, partidaId);
        batch.set(docRef, { ...item, _orden: index, _ts: serverTimestamp() });
      });

      // Guardar especialidades si existen en el mismo batch
      if (specialtyData) {
        const projectRef = doc(db, "proyectos", proyectoId);
        const payload: Record<string, unknown> = {
          actualizadoEn: serverTimestamp(),
        };
        if (specialtyData.electrico)
          payload.electrico_v1 = specialtyData.electrico;
        if (specialtyData.gas) payload.gas_v3 = specialtyData.gas;
        if (specialtyData.termico) payload.termico_v1 = specialtyData.termico;
        if (specialtyData.geometrico)
          payload.geometrico_v1 = specialtyData.geometrico;
        batch.set(projectRef, payload, { merge: true });
      }

      await batch.commit();

      return {
        id: budgetId,
        version: nextVersion,
        hash: estado.integrityHash || "hash_generado",
      };
    } catch (error) {
      console.error("🔥 Error crítico en presupuestoService:", error);
      throw error;
    }
  },

  /**
   * Recupera una versión específica del historial.
   */
  async getVersion(
    presupuestoId: string,
    version: number,
  ): Promise<Presupuesto | null> {
    const q = query(
      collection(db, COLLECTIONS.HISTORIAL),
      where("presupuestoId", "==", presupuestoId),
      where("version", "==", version),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data().data as Presupuesto;
  },

  /**
   * Registra un evento de auditoría independiente.
   */
  async addAuditLog(proyectoId: string, log: AuditLogEntry) {
    try {
      const logRef = collection(
        db,
        "proyectos",
        proyectoId,
        COLLECTIONS.AUDIT_LOGS,
      );
      await addDoc(logRef, {
        ...log,
        timestamp: serverTimestamp(),
      });
    } catch {
      throw new Error(
        "No se pudo registrar la auditoría. Operación cancelada.",
      );
    }
  },

  /**
   * Recupera el presupuesto actual de un proyecto uniendo cabecera y subcolección de partidas.
   */
  async getByProyecto(proyectoId: string): Promise<Presupuesto | null> {
    const estadoRes = await estadoHerramientaService.cargar<
      Omit<Presupuesto, "items">
    >(proyectoId, "presupuesto");
    if (!estadoRes.estado) return null;

    const cabecera = estadoRes.estado.data;

    // Leer subcolección de partidas
    const q = query(
      collection(
        db,
        "proyectos",
        proyectoId,
        "herramientas",
        "presupuesto",
        "partidas",
      ),
      orderBy("_orden", "asc"),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data()) as PresupuestoItem[];

    return {
      ...cabecera,
      items,
    } as Presupuesto;
  },

  /**
   * Recupera el historial de cambios.
   */
  async getHistory(presupuestoId: string) {
    const q = query(
      collection(db, COLLECTIONS.HISTORIAL),
      where("presupuestoId", "==", presupuestoId),
      orderBy("version", "desc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  },

  /**
   * Obtiene la lista maestra de recursos normalizados para una organización.
   *
   * @deprecated-path organizaciones/{orgId}/recursos
   * Pendiente migración a colección plana `recursos/` con organizationId.
   * No cambiar sin script de backfill — ver ResourceRepository.ts y DATA_MODEL.md.
   */
  async getRecursosMaestros(orgId: string): Promise<Resource[]> {
    const q = query(
      collection(db, `organizaciones/${orgId}/recursos`),
      where("activo", "==", true),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Resource);
  },

  /**
   * Obtiene todos los proyectos activos.
   */
  async getProjects(): Promise<Record<string, unknown>[]> {
    const q = query(
      collection(db, "proyectos"),
      orderBy("actualizadoEn", "desc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  /**
   * Recupera los logs de auditoría de un proyecto.
   */
  async getAuditLogs(proyectoId: string): Promise<AuditLogEntry[]> {
    const q = query(
      collection(db, "proyectos", proyectoId, COLLECTIONS.AUDIT_LOGS),
      orderBy("timestamp", "desc"),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        timestamp: data.timestamp?.toDate
          ? data.timestamp.toDate().toISOString()
          : new Date().toISOString(),
      } as AuditLogEntry;
    });
  },
};
