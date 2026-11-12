/**
 * OBRAPRO CHILE — Servicio de Configuración Económica
 *
 * Resuelve la configuración económica vigente (NCh 1156):
 *   1. Override del proyecto:  proyectos/{id}/configuracion/economica
 *   2. Default organizacional: configuracion_economica/global
 *   3. Semilla de código:      CONFIGURACION_ECONOMICA_DEFAULT
 *
 * REGLAS:
 *  - Firestore es la fuente de verdad; localStorage SOLO caché de lectura.
 *  - Toda edición crea una NUEVA versión (historial inmutable) + audit log.
 *  - En Modo Demo (sin Firebase) degrada a localStorage con las mismas
 *    garantías de versionado local.
 */

import { db, isFirebaseReady } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  orderBy,
  query,
  getDocs,
  serverTimestamp,
  writeBatch,
  limit,
} from "firebase/firestore";
import {
  ConfiguracionEconomica,
  CONFIGURACION_ECONOMICA_DEFAULT,
  validarConfiguracionEconomica,
  type GrupoDesglose,
  type LineaDesglose,
} from "@/lib/domain/economia";
import { CalculationEngine } from "@/lib/engines/CalculationEngine";
import { safeGetItem, safeSetItem } from "@/lib/utils/storage";
import { sinUndefined } from "@/lib/utils/firestoreData";

const COL_GLOBAL = "configuracion_economica"; // doc "global"
const SUBCOL_PROYECTO = "configuracion"; // doc "economica"
const SUBCOL_HISTORIAL = "historial";

const cacheKeyGlobal = () => "obrapro_config_economica_global";
const cacheKeyProyecto = (proyectoId: string) =>
  `proyecto_${proyectoId}_config_economica`;


/** Categorías del desglose anterior (`config/pie_presupuesto`) → grupo actual. */
const GRUPO_DE_CATEGORIA_ANTERIOR: Record<string, GrupoDesglose> = {
  profesionales: "indirectos_obra",
  instalaciones_faena: "indirectos_obra",
  ensayos: "indirectos_obra",
  movilizacion: "indirectos_obra",
  otros_gg: "indirectos_obra",
  seguros: "gg_garantias_seguros",
  administracion: "gg_oficina_central",
};

interface LineaAnterior {
  id?: string;
  categoria?: string;
  descripcion?: string;
  montoFijo?: number;
  pctSobreCD?: number;
  notas?: string;
}

/** Convierte una línea del desglose anterior a la estructura actual. */
export function convertirLineaAnterior(l: LineaAnterior, i: number): LineaDesglose {
  const grupo = GRUPO_DE_CATEGORIA_ANTERIOR[l.categoria ?? ""] ?? "indirectos_obra";
  const base = {
    id: l.id || `gg-anterior-${i}`,
    grupo,
    descripcion: l.descripcion?.trim() || "Línea importada",
    ...(l.notas ? { notas: l.notas } : {}),
  };
  return typeof l.montoFijo === "number" && l.montoFijo > 0
    ? { ...base, modo: "global", monto: l.montoFijo, cantidad: 1 }
    : { ...base, modo: "pct_cd", ...(typeof l.pctSobreCD === "number" ? { pct: l.pctSobreCD } : {}) };
}

export const configuracionEconomicaService = {
  /**
   * Configuración vigente para un proyecto (override → global → semilla).
   * Cachea el resultado en localStorage para lecturas offline.
   */
  async getVigente(
    proyectoId?: string | null,
  ): Promise<ConfiguracionEconomica> {
    if (proyectoId) {
      const propia = await this.getDeProyecto(proyectoId);
      if (propia) return propia;
    }
    return this.getGlobal();
  },

  async getGlobal(): Promise<ConfiguracionEconomica> {
    if (!isFirebaseReady) {
      return safeGetItem(cacheKeyGlobal(), CONFIGURACION_ECONOMICA_DEFAULT);
    }
    try {
      const snap = await getDoc(doc(db, COL_GLOBAL, "global"));
      if (snap.exists()) {
        const cfg = snap.data() as ConfiguracionEconomica;
        safeSetItem(cacheKeyGlobal(), cfg); // caché de lectura
        return cfg;
      }
      return CONFIGURACION_ECONOMICA_DEFAULT;
    } catch {
      // Sin red: servir caché
      return safeGetItem(cacheKeyGlobal(), CONFIGURACION_ECONOMICA_DEFAULT);
    }
  },

  async getDeProyecto(
    proyectoId: string,
  ): Promise<ConfiguracionEconomica | null> {
    if (!isFirebaseReady) {
      return safeGetItem<ConfiguracionEconomica | null>(
        cacheKeyProyecto(proyectoId),
        null,
      );
    }
    try {
      const snap = await getDoc(
        doc(db, "proyectos", proyectoId, SUBCOL_PROYECTO, "economica"),
      );
      if (!snap.exists()) return null;
      const cfg = snap.data() as ConfiguracionEconomica;
      safeSetItem(cacheKeyProyecto(proyectoId), cfg);
      return cfg;
    } catch {
      return safeGetItem<ConfiguracionEconomica | null>(
        cacheKeyProyecto(proyectoId),
        null,
      );
    }
  },

  /**
   * Versiona una nueva configuración (global o de proyecto).
   * Valida → incrementa versión → escribe doc vigente + snapshot en
   * historial + audit log, todo en batch atómico.
   */
  async guardar(
    nueva: Omit<ConfiguracionEconomica, "version" | "vigenciaDesde">,
    userId: string,
    razon: string,
  ): Promise<ConfiguracionEconomica> {
    const anterior =
      nueva.ambito === "proyecto" && nueva.proyectoId
        ? await this.getDeProyecto(nueva.proyectoId)
        : await this.getGlobal();

    // Las líneas del desglose traen campos opcionales vacíos
    // (`meses`, `pct`…): Firestore rechaza `undefined`.
    const versionada: ConfiguracionEconomica = sinUndefined({
      ...nueva,
      version: (anterior?.version ?? 0) + 1,
      vigenciaDesde: new Date().toISOString(),
      actualizadoPor: userId,
      razon,
    });
    validarConfiguracionEconomica(versionada);

    // Modo Demo: versionar solo en caché local
    if (!isFirebaseReady) {
      const key =
        versionada.ambito === "proyecto" && versionada.proyectoId
          ? cacheKeyProyecto(versionada.proyectoId)
          : cacheKeyGlobal();
      safeSetItem(key, versionada);
      safeSetItem(`${key}_v${versionada.version}`, versionada);
      return versionada;
    }

    const auditLog = await CalculationEngine.generateAuditLog(
      "UPDATE_CONFIG_ECONOMICA",
      userId,
      razon,
    );

    const batch = writeBatch(db);
    const vigenteRef =
      versionada.ambito === "proyecto" && versionada.proyectoId
        ? doc(
            db,
            "proyectos",
            versionada.proyectoId,
            SUBCOL_PROYECTO,
            "economica",
          )
        : doc(db, COL_GLOBAL, "global");

    batch.set(vigenteRef, { ...versionada, _ts: serverTimestamp() });
    batch.set(doc(collection(vigenteRef, SUBCOL_HISTORIAL)), {
      ...versionada,
      integrityHash: auditLog.integrityHash,
      _ts: serverTimestamp(),
    });
    if (versionada.ambito === "proyecto" && versionada.proyectoId) {
      batch.set(
        doc(collection(db, "proyectos", versionada.proyectoId, "audit_logs")),
        { ...auditLog, timestamp: serverTimestamp() },
      );
    }
    await batch.commit();

    // Refrescar caché
    const key =
      versionada.ambito === "proyecto" && versionada.proyectoId
        ? cacheKeyProyecto(versionada.proyectoId)
        : cacheKeyGlobal();
    safeSetItem(key, versionada);
    return versionada;
  },

  /**
   * Desglose de gastos generales guardado por la pantalla anterior del pie de
   * presupuesto (`proyectos/{id}/config/pie_presupuesto`), que el presupuesto
   * maestro nunca leía. Se ofrece para importarlo una vez; null si no existe.
   */
  async leerDesgloseAnterior(proyectoId: string): Promise<LineaDesglose[] | null> {
    if (!isFirebaseReady) return null;
    try {
      const snap = await getDoc(doc(db, "proyectos", proyectoId, "config", "pie_presupuesto"));
      if (!snap.exists()) return null;
      const lineas = (snap.data()?.detalleGG ?? []) as LineaAnterior[];
      return lineas.length ? lineas.map(convertirLineaAnterior) : null;
    } catch {
      return null;
    }
  },

  /** Historial de versiones (más reciente primero). */
  async getHistorial(
    proyectoId?: string | null,
    max = 20,
  ): Promise<ConfiguracionEconomica[]> {
    if (!isFirebaseReady) return [];
    try {
      const base = proyectoId
        ? doc(db, "proyectos", proyectoId, SUBCOL_PROYECTO, "economica")
        : doc(db, COL_GLOBAL, "global");
      const q = query(
        collection(base, SUBCOL_HISTORIAL),
        orderBy("version", "desc"),
        limit(max),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ConfiguracionEconomica);
    } catch {
      return [];
    }
  },
};
