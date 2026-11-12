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
 *
 * ESCRITURA ATÓMICA (oct-2026):
 *  - Con conexión, `guardar` lee la versión y escribe estado + historial +
 *    auditoría dentro de una transacción: dos pestañas o dispositivos no
 *    pueden producir la misma versión ni pisarse sin saberlo.
 *  - Con `versionEsperada`, si la versión del servidor no es la que el
 *    cliente conocía, no escribe y lanza `ConflictoVersionError`.
 *  - Sin conexión (la transacción no puede leer el servidor) cae a una
 *    escritura en lote que el SDK encola en IndexedDB y envía al volver la
 *    señal. Esa escritura NO puede validarse contra el servidor: queda
 *    marcada `sinConexion: true` para auditarla.
 */

import { auth, db, isFirebaseReady } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { CalculationEngine } from "@/lib/engines/CalculationEngine";
import { MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA } from "@/lib/domain/engineering/motorVersiones";
import { orgPersonalId } from "@/types/organizacion";
import { sinUndefined } from "@/lib/utils/firestoreData";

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
  | "libroobra"
  | "memoria-electrico"
  | "memoria-gas"
  | "memoria-sanitario"
  | "memoria-termico"
  | "gas-proyecto"
  | "glp-dimensionamiento"
  | "sanitario-proyecto"
  | "cuadro-tramos-agua"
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
  | "flujo-termico";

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
  /** Escrito sin conexión: no se pudo validar la versión contra el servidor. */
  sinConexion?: boolean;
}

export interface OpcionesGuardado {
  /**
   * Versión del servidor que el cliente conocía al editar. Si no coincide,
   * otro cliente guardó entre medio: no se escribe y se lanza
   * `ConflictoVersionError`. Sin este dato se guarda igual (atómico, pero sin
   * detección de conflicto), como hacían los llamadores antiguos.
   */
  versionEsperada?: number;
}

/** Otro cliente guardó una versión distinta de la que este cliente conocía. */
export class ConflictoVersionError extends Error {
  constructor(
    public readonly herramienta: string,
    public readonly versionEsperada: number,
    public readonly versionRemota: number,
  ) {
    super(
      `CONFLICTO_VERSION: ${herramienta} esperaba la versión ${versionEsperada} y el servidor tiene la ${versionRemota}.`,
    );
    this.name = "ConflictoVersionError";
  }
}

/** Errores de Firestore que significan «sin conexión con el servidor». */
export function esErrorSinConexion(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const msg = error instanceof Error ? error.message : "";
  return (
    code === "unavailable" ||
    code === "deadline-exceeded" ||
    /client is offline|offline/i.test(msg)
  );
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
    opciones: OpcionesGuardado = {},
  ): Promise<EstadoHerramienta<T>> {
    const payloadSize = JSON.stringify(data).length;
    if (payloadSize > 800000) {
      throw new Error(
        `PAYLOAD_TOO_LARGE: El payload de la herramienta ${herramienta} excede los 800KB (${Math.round(payloadSize / 1024)}KB). Debe particionarse en subcolecciones.`,
      );
    }
    if (!isFirebaseReady) throw new Error("Firebase no inicializado");

    const userId = usuarioActual();
    const auditLog = await CalculationEngine.generateAuditLog(
      `UPDATE_${herramienta.toUpperCase()}`,
      userId,
      razon,
    );
    const ref = doc(db, "proyectos", proyectoId, "herramientas", herramienta);
    // Firestore rechaza `undefined` (p. ej. un campo opcional sin declarar como
    // `proyecto.empalmeAmp`) y el guardado completo fallaba sin avisar al usuario.
    const dataLimpia = sinUndefined(data);
    const construir = (versionPrevia: number, sinConexion: boolean): EstadoHerramienta<T> => ({
      data: dataLimpia,
      version: versionPrevia + 1,
      ...(MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA[herramienta]
        ? { versionMotor: MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA[herramienta] }
        : {}),
      actualizadoEn: new Date().toISOString(),
      actualizadoPor: userId,
      ...(userId !== "anonimo" ? { organizationId: orgPersonalId(userId) } : {}),
      razon,
      integrityHash: auditLog.integrityHash,
      ...(sinConexion ? { sinConexion: true } : {}),
    });

    try {
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const versionRemota = snap.exists()
          ? ((snap.data() as Partial<EstadoHerramienta<T>>).version ?? 0)
          : 0;
        if (
          opciones.versionEsperada !== undefined &&
          versionRemota !== opciones.versionEsperada
        ) {
          throw new ConflictoVersionError(herramienta, opciones.versionEsperada, versionRemota);
        }
        const estado = construir(versionRemota, false);
        tx.set(ref, { ...estado, _ts: serverTimestamp() });
        tx.set(doc(collection(ref, "historial")), { ...estado, _ts: serverTimestamp() });
        tx.set(doc(collection(db, "proyectos", proyectoId, "audit_logs")), {
          ...auditLog,
          herramienta,
          timestamp: serverTimestamp(),
        });
        return estado;
      });
    } catch (error) {
      if (error instanceof ConflictoVersionError) throw error;
      if (!esErrorSinConexion(error)) {
        console.error(
          `[estadoHerramientaService] Error guardando ${herramienta} en Firestore:`,
          error,
        );
        throw error;
      }
    }

    // Sin conexión: lote encolado por el SDK; versión según lo que el cliente conoce.
    const versionLocal =
      opciones.versionEsperada ??
      ((await this.cargar<T>(proyectoId, herramienta)).estado?.version ?? 0);
    const estado = construir(versionLocal, true);
    const batch = writeBatch(db);
    batch.set(ref, { ...estado, _ts: serverTimestamp() });
    batch.set(doc(collection(ref, "historial")), { ...estado, _ts: serverTimestamp() });
    batch.set(doc(collection(db, "proyectos", proyectoId, "audit_logs")), {
      ...auditLog,
      herramienta,
      timestamp: serverTimestamp(),
    });
    await batch.commit();
    return estado;
  },
};
