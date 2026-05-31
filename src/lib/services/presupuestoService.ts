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
  writeBatch 
} from "firebase/firestore";
import { Presupuesto, AuditLogEntry, Resource } from "@/types/presupuestos";
import { CalculationEngine } from "@/lib/engines/CalculationEngine";

const COLLECTIONS = {
  PRESUPUESTOS: "presupuestos",
  HISTORIAL: "presupuestos_historial",
  AUDIT_LOGS: "audit_logs"
};

export const presupuestoService = {
  
  /**
   * Persiste un presupuesto con validación previa y registro de auditoría.
   */
  async savePresupuesto(
    presupuesto: Presupuesto, 
    userId: string, 
    razon: string,
    specialtyData?: { electrico?: unknown, gas?: unknown, termico?: unknown, geometrico?: unknown }
  ): Promise<{ id: string, version: number, hash: string }> {
    try {
      // 1. Validación Técnica y Cálculo de Totales (Motor)
      // Esto asegura que los totales sean correctos antes de guardar
      const validado = CalculationEngine.calculateBudget(presupuesto);
      
      const nextVersion = (presupuesto.version || 0) + 1;
      const budgetId = presupuesto.id;

      // Generar Hash de Integridad Determinista
      const auditLog = await CalculationEngine.generateAuditLog(
        budgetId ? "UPDATE_BUDGET" : "CREATE_BUDGET",
        userId,
        razon
      );

      const batch = writeBatch(db);
      
      const budgetRef = budgetId 
        ? doc(db, COLLECTIONS.PRESUPUESTOS, budgetId)
        : doc(collection(db, COLLECTIONS.PRESUPUESTOS));
      
      const finalBudgetId = budgetRef.id;

      const budgetData = {
        ...validado,
        id: finalBudgetId,
        version: nextVersion,
        actualizadoEn: serverTimestamp(),
        integrityHash: auditLog.integrityHash // Guardar hash en el documento principal
      };

      batch.set(budgetRef, budgetData, { merge: true });

      // 2. Registro en Historial (Snapshot Completo)
      const historyRef = doc(collection(db, COLLECTIONS.HISTORIAL));
      batch.set(historyRef, {
        presupuestoId: finalBudgetId,
        version: nextVersion,
        data: validado,
        userId,
        razon,
        integrityHash: auditLog.integrityHash,
        timestamp: serverTimestamp()
      });

      // 3. Registro de Auditoría en el Proyecto
      const logRef = doc(collection(db, `proyectos/${presupuesto.proyectoId}/${COLLECTIONS.AUDIT_LOGS}`));
      batch.set(logRef, {
        ...auditLog,
        timestamp: serverTimestamp()
      });

      // 4. Snapshot Atómico de Especialidades
      if (specialtyData && presupuesto.proyectoId) {
        const projectRef = doc(db, "proyectos", presupuesto.proyectoId);
        const payload: Record<string, unknown> = { actualizadoEn: serverTimestamp() };
        
        if (specialtyData.electrico) payload.electrico_v1 = specialtyData.electrico;
        if (specialtyData.gas) payload.gas_v3 = specialtyData.gas;
        if (specialtyData.termico) payload.termico_v1 = specialtyData.termico;
        if (specialtyData.geometrico) payload.geometrico_v1 = specialtyData.geometrico;
        
        batch.set(projectRef, payload, { merge: true });
      }

      await batch.commit();
      return { id: finalBudgetId, version: nextVersion, hash: auditLog.integrityHash };

    } catch (error) {
      console.error("🔥 Error crítico en presupuestoService:", error);
      throw error;
    }
  },

  /**
   * Recupera una versión específica del historial.
   */
  async getVersion(presupuestoId: string, version: number): Promise<Presupuesto | null> {
    const q = query(
      collection(db, COLLECTIONS.HISTORIAL),
      where("presupuestoId", "==", presupuestoId),
      where("version", "==", version),
      limit(1)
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
      const logRef = collection(db, "proyectos", proyectoId, COLLECTIONS.AUDIT_LOGS);
      await addDoc(logRef, {
        ...log,
        timestamp: serverTimestamp()
      });
    } catch {
      throw new Error("No se pudo registrar la auditoría. Operación cancelada.");
    }
  },

  /**
   * Recupera el presupuesto actual de un proyecto.
   */
  async getByProyecto(proyectoId: string): Promise<Presupuesto | null> {
    const q = query(
      collection(db, COLLECTIONS.PRESUPUESTOS),
      where("proyectoId", "==", proyectoId),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as Presupuesto;
  },

  /**
   * Recupera el historial de cambios.
   */
  async getHistory(presupuestoId: string) {
    const q = query(
      collection(db, COLLECTIONS.HISTORIAL),
      where("presupuestoId", "==", presupuestoId),
      orderBy("version", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data());
  },

  /**
   * Obtiene la lista maestra de recursos normalizados.
   */
  async getRecursosMaestros(): Promise<Resource[]> {
    const now = new Date().toISOString();
    // En producción esto leería de una colección 'recursos_maestros'
    return [
      { 
        id: "mat_01", 
        descripcion: "Cemento Polpaico Especial", 
        category: "material", 
        unidad: "un", 
        priceHistory: [{ price: 8500, date: now, source: "Maestro Central" }],
        lastUpdated: now,
        version: 1
      },
      { 
        id: "mat_02", 
        descripcion: "Fierro Estriado 10mm", 
        category: "material", 
        unidad: "m", 
        priceHistory: [{ price: 1200, date: now, source: "Maestro Central" }],
        lastUpdated: now,
        version: 1
      },
      { 
        id: "mo_01", 
        descripcion: "Maestro Albañil", 
        category: "labor", 
        unidad: "día", 
        priceHistory: [{ price: 45000, date: now, source: "Maestro Central" }],
        lastUpdated: now,
        version: 1
      },
      { 
        id: "mo_02", 
        descripcion: "Ayudante Albañil", 
        category: "labor", 
        unidad: "día", 
        priceHistory: [{ price: 30000, date: now, source: "Maestro Central" }],
        lastUpdated: now,
        version: 1
      },
      { 
        id: "eq_01", 
        descripcion: "Betonera 150L", 
        category: "equipment", 
        unidad: "día", 
        priceHistory: [{ price: 15000, date: now, source: "Maestro Central" }],
        lastUpdated: now,
        version: 1
      },
    ];
  },

  /**
   * Obtiene todos los proyectos activos.
   */
  async getProjects(): Promise<Record<string, unknown>[]> {
    const q = query(collection(db, "proyectos"), orderBy("actualizadoEn", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  /**
   * Recupera los logs de auditoría de un proyecto.
   */
  async getAuditLogs(proyectoId: string): Promise<AuditLogEntry[]> {
    const q = query(
      collection(db, "proyectos", proyectoId, COLLECTIONS.AUDIT_LOGS),
      orderBy("timestamp", "desc"),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => {
      const data = d.data();
      return { 
        id: d.id, 
        ...data,
        timestamp: data.timestamp?.toDate ? data.timestamp.toDate().toISOString() : new Date().toISOString()
      } as AuditLogEntry;
    });
  }
};
