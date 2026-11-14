/**
 * OBRAPRO CHILE — Servicio de Parte Diario / Libro de Obras
 *
 * Wrapper de dominio sobre estadoHerramientaService para el Parte Diario.
 * Gestión offline-first: persiste en Firestore (IndexedDB persistence habilitada
 * en firebase.ts) sin sync-engine propio (ADR-001 + Fase 1 Paso 10).
 *
 * Patrón idéntico a configuracionEconomicaService.ts (domain/economia).
 * Persistencia: proyectos/{id}/herramientas/parte-diario + historial + audit_log.
 *
 * VÍNCULO CON GANTT: el avance de actividades del parte diario alimenta
 * el % ejecutado de partidas en motor-gantt.ts (implementado en Entregable 2).
 */

import { estadoHerramientaService } from "./estadoHerramientaService";
import type {
  ParteDiario,
  ActividadParte,
  LineaDotacion,
  LineaEquipo,
} from "@/lib/domain/obra/tipos";
import { ObraError } from "@/lib/domain/obra/tipos";
import { defaultParteDiario } from "@/lib/domain/obra/defaults";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDocs,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";

const HERRAMIENTA = "parte-diario" as const;

/**
 * El parte diario se guarda como un MAP de fecha (YYYY-MM-DD) → ParteDiario.
 * Esto permite offline-first: un solo documento Firestore por proyecto
 * contiene todos los partes, evitando lecturas por colección sin joins.
 */
export type EstadoParteDiario = {
  /** Map fecha ISO (YYYY-MM-DD) → ParteDiario. */
  partes: Record<string, ParteDiario>;
};

const DEFAULT_ESTADO: EstadoParteDiario = { partes: {} };

export const obraService = {
  // ---------------------------------------------------------------------------
  // CARGAR
  // ---------------------------------------------------------------------------

  /**
   * Carga todos los partes diarios del proyecto leyendo la subcolección.
   */
  async cargar(proyectoId: string): Promise<EstadoParteDiario> {
    const estadoRes = await estadoHerramientaService.cargar<
      Omit<EstadoParteDiario, "partes">
    >(proyectoId, HERRAMIENTA);

    // Leer subcolección de registros
    const partesRef = collection(
      db,
      "proyectos",
      proyectoId,
      "herramientas",
      HERRAMIENTA,
      "registros",
    );
    const snap = await getDocs(partesRef);

    const partes: Record<string, ParteDiario> = {};
    snap.docs.forEach((d) => {
      partes[d.id] = d.data() as ParteDiario;
    });

    return { partes };
  },

  // ---------------------------------------------------------------------------
  // OBTENER PARTE DE UNA FECHA
  // ---------------------------------------------------------------------------

  /**
   * Obtiene el parte diario de una fecha específica.
   * Retorna null si no existe parte para esa fecha.
   */
  async obtenerParte(
    proyectoId: string,
    fecha: string,
  ): Promise<ParteDiario | null> {
    const estado = await this.cargar(proyectoId);
    return estado.partes[fecha] ?? null;
  },

  // ---------------------------------------------------------------------------
  // CREAR / ACTUALIZAR PARTE
  // ---------------------------------------------------------------------------

  /**
   * Crea un nuevo parte diario para una fecha escribiéndolo en subcolección.
   */
  async crearParte(
    proyectoId: string,
    organizationId: string,
    fecha: string,
    creadoPor: string,
  ): Promise<ParteDiario> {
    const estado = await this.cargar(proyectoId);
    if (estado.partes[fecha]) {
      throw new ObraError(
        "FECHA_DUPLICADA",
        "fecha",
        `Ya existe un parte diario para la fecha ${fecha}.`,
      );
    }

    const parte = defaultParteDiario(
      proyectoId,
      organizationId,
      fecha,
      creadoPor,
    );

    const batch = writeBatch(db);

    // El documento metadata en estadoHerramientaService se actualiza para la auditoría y control de versión
    await estadoHerramientaService.guardar<Omit<EstadoParteDiario, "partes">>(
      proyectoId,
      HERRAMIENTA,
      {} as unknown as Omit<EstadoParteDiario, "partes">,
      `Parte diario ${fecha} creado`,
    );

    // Guardar en subcolección
    const registroRef = doc(
      db,
      "proyectos",
      proyectoId,
      "herramientas",
      HERRAMIENTA,
      "registros",
      fecha,
    );
    batch.set(registroRef, { ...parte, _ts: serverTimestamp() });
    await batch.commit();

    return parte;
  },

  /**
   * Actualiza un parte diario existente escribiendo en subcolección.
   */
  async actualizarParte(
    proyectoId: string,
    fecha: string,
    updates: Partial<
      Omit<
        ParteDiario,
        | "fecha"
        | "proyectoId"
        | "organizationId"
        | "version"
        | "creadoEn"
        | "creadoPor"
      >
    >,
    razon: string,
  ): Promise<ParteDiario> {
    if (!razon.trim()) {
      throw new ObraError(
        "RAZON_REQUERIDA",
        "razon",
        "Se requiere una razón para actualizar el parte.",
      );
    }

    const estado = await this.cargar(proyectoId);
    const parteExistente = estado.partes[fecha];
    if (!parteExistente) {
      throw new ObraError(
        "PARTE_NO_ENCONTRADO",
        "fecha",
        `No existe parte diario para la fecha ${fecha}.`,
      );
    }

    const parteActualizado: ParteDiario = {
      ...parteExistente,
      ...updates,
      actualizadoEn: new Date().toISOString(),
      razon,
    };

    const batch = writeBatch(db);

    await estadoHerramientaService.guardar<Omit<EstadoParteDiario, "partes">>(
      proyectoId,
      HERRAMIENTA,
      {} as unknown as Omit<EstadoParteDiario, "partes">,
      razon,
    );

    const registroRef = doc(
      db,
      "proyectos",
      proyectoId,
      "herramientas",
      HERRAMIENTA,
      "registros",
      fecha,
    );
    batch.update(registroRef, { ...parteActualizado, _ts: serverTimestamp() });
    await batch.commit();

    return parteActualizado;
  },

  // ---------------------------------------------------------------------------
  // HELPERS DE CONSULTA (sin efectos secundarios)
  // ---------------------------------------------------------------------------

  /**
   * Devuelve los partes ordenados cronológicamente (más reciente primero).
   */
  partesOrdenados(estado: EstadoParteDiario): ParteDiario[] {
    return Object.values(estado.partes).sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime(),
    );
  },

  /**
   * Calcula el total de personas en obra para un parte dado.
   */
  totalDotacion(dotacion: LineaDotacion[]): number {
    return dotacion.reduce((sum, d) => sum + d.cantidad, 0);
  },

  /**
   * Calcula el avance total por descripción de actividad en todos los partes.
   * Base para el vínculo con motor-gantt.ts (Entregable 2).
   */
  avancePorActividad(
    estado: EstadoParteDiario,
  ): Record<
    string,
    { descripcion: string; totalEjecutado: number; unidad: string }
  > {
    const acumulado: Record<
      string,
      { descripcion: string; totalEjecutado: number; unidad: string }
    > = {};

    for (const parte of Object.values(estado.partes)) {
      for (const act of parte.actividades) {
        const key = act.tareaGanttId ?? act.descripcion;
        if (!acumulado[key]) {
          acumulado[key] = {
            descripcion: act.descripcion,
            totalEjecutado: 0,
            unidad: act.unidad,
          };
        }
        acumulado[key].totalEjecutado += act.cantidadEjecutada;
      }
    }
    return acumulado;
  },
};
