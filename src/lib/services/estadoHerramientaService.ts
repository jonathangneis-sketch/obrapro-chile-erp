/**
 * OBRAPRO CHILE - Servicio de Estado de Herramientas por Proyecto
 *
 * Persistencia unificada del estado de las herramientas de ingenieria
 * (cubicaciones, itemizado, APU, presupuesto, especialidades).
 *
 * ARQUITECTURA:
 *  - Firestore = FUENTE DE VERDAD:  proyectos/{id}/herramientas/{tool}
 *  - Historial inmutable:           .../herramientas/{tool}/historial/{auto}
 *  - Auditoria por cambio:          proyectos/{id}/audit_logs
 *  - localStorage = SOLO CACHE de lectura
 *  - Modo Demo (sin Firebase): degrada a localStorage con versionado local.
 */

import { auth, db, isFirebaseReady } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { CalculationEngine } from "@/lib/engines/CalculationEngine";
import { MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA } from "@/lib/domain/engineering/motorVersiones";
import { orgPersonalId } from "@/types/organizacion";

export type HerramientaId =
  | "cubicaciones"
  | "itemizado"
  | "apu"
  | "presupuesto"
  | "electrico"
  | "puesta_tierra"
  | "alimentador"
  | "gas"
  | "sanitario"
  | "termico"
  | "alcantarillado"
  | "estructural"
  | "estructural-matricial"
  | "mecanica-suelos"
  | "libroobra"
  | "memoria-electrico"
  | "memoria-gas"
  | "memoria-sanitario"
  | "memoria-termico"
  | "memoria-estructural"
  | "gas-proyecto"
  | "glp-dimensionamiento"
  | "sanitario-proyecto"
  | "termico-proyecto"
  | "expediente-dom"
  | "parte-diario"
  | "permisos"
  | "ridda"
  | "cuadro-cargas-sec"
  | "programacion"
  | "sso"
  // Pestañas de verificacion normativa (Parte A, 0.30.0): antes vivian en
  // useState y se perdian al cambiar de pestaña.
  | "verificacion-ric"
  | "cortocircuito-ric"
  | "verificacion-ridaa"
  | "verificacion-ds66"
  // Ingeniería guiada por pasos: un estado por especialidad y uno común.
  | "datos-proyecto-ing"
  | "flujo-electrico"
  | "flujo-gas"
  | "flujo-sanitario"
  | "flujo-termico"
  | "flujo-estructural";

export interface EstadoHerramienta<T> {
  data: T;
  version: number;
  /** Identifica la versión del motor que produjo el último estado de cálculo. */
  versionMotor?: string;
  actualizadoEn: string;
  actualizadoPor: string;
  organizationId?: string;
  razon: string;
  integrityHash?: string;
}

export interface ResultadoCarga<T> {
  estado: EstadoHerramienta<T> | null;
  origen: "remoto" | "ninguno";
}

function usuarioActual(): string {
  try {
    return auth?.currentUser?.uid ?? "anonimo";
  } catch {
    return "anonimo";
  }
}

export const estadoHerramientaService = {
  async cargar<T>(
    proyectoId: string,
    herramienta: HerramientaId,
  ): Promise<ResultadoCarga<T>> {
    if (!isFirebaseReady) return { estado: null, origen: "ninguno" };

    try {
      const snap = await getDoc(
        doc(db, "proyectos", proyectoId, "herramientas", herramienta),
      );
      if (!snap.exists()) return { estado: null, origen: "ninguno" };
      const estado = snap.data() as EstadoHerramienta<T>;
      return { estado, origen: "remoto" };
    } catch (error) {
      // Silenciar errores de permisos para sesiones anónimas/guest:
      // los usuarios sin organizationId en su JWT reciben 'permission-denied'
      // pero el fallback a localStorage ya maneja el estado sin datos remotos.
      const code = (error as { code?: string }).code;
      if (code !== "permission-denied") {
        console.error(
          `[estadoHerramientaService] Error cargando ${herramienta}:`,
          error,
        );
      }
      return { estado: null, origen: "ninguno" };
    }
  },

  async guardar<T>(
    proyectoId: string,
    herramienta: HerramientaId,
    data: T,
    razon: string = `Actualizacion de ${herramienta}`,
  ): Promise<EstadoHerramienta<T>> {
    const payloadSize = JSON.stringify(data).length;
    if (payloadSize > 800000) {
      throw new Error(
        `PAYLOAD_TOO_LARGE: El payload de la herramienta ${herramienta} excede los 800KB (${Math.round(payloadSize / 1024)}KB). Debe particionarse en subcolecciones.`,
      );
    }

    const previo = await this.cargar<T>(proyectoId, herramienta);
    const userId = usuarioActual();

    const auditLog = await CalculationEngine.generateAuditLog(
      `UPDATE_${herramienta.toUpperCase()}`,
      userId,
      razon,
    );

    const estado: EstadoHerramienta<T> = {
      data,
      version: (previo.estado?.version ?? 0) + 1,
      ...(MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA[herramienta]
        ? { versionMotor: MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA[herramienta] }
        : {}),
      actualizadoEn: new Date().toISOString(),
      actualizadoPor: userId,
      ...(userId !== "anonimo"
        ? { organizationId: orgPersonalId(userId) }
        : {}),
      razon,
      integrityHash: auditLog.integrityHash,
    };

    if (!isFirebaseReady) throw new Error("Firebase no inicializado");

    try {
      const batch = writeBatch(db);
      const ref = doc(db, "proyectos", proyectoId, "herramientas", herramienta);
      batch.set(ref, { ...estado, _ts: serverTimestamp() });
      batch.set(doc(collection(ref, "historial")), {
        ...estado,
        _ts: serverTimestamp(),
      });
      batch.set(doc(collection(db, "proyectos", proyectoId, "audit_logs")), {
        ...auditLog,
        herramienta,
        timestamp: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      console.error(
        `[estadoHerramientaService] Error guardando ${herramienta} en Firestore:`,
        error,
      );
      throw error;
    }
    return estado;
  },
};
