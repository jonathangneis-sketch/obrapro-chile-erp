import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// ── Tipos de disciplina soportadas ────────────────────────────────────────────
export type DisciplinaIngenieria =
  | "electrico"
  | "sanitario"
  | "gas"
  | "termico"
  | "estructural"
  | "mecanica_suelos"
  | "cubicacion"
  | "topografia"
  | "bim";

// ── Estado del módulo de ingeniería ───────────────────────────────────────────
export type EstadoModuloIngenieria =
  | "sin_datos"    // Nunca se ha guardado nada
  | "en_progreso"  // Tiene datos pero no está completo
  | "calculado"    // Completado y verificado
  | "aprobado";    // Visado por ITO o gerente

// ── Metadatos del módulo ──────────────────────────────────────────────────────
export interface ModuloIngenieriaMetadata {
  disciplina: DisciplinaIngenieria;
  proyectoId: string;
  organizationId: string;
  estado: EstadoModuloIngenieria;
  /** Resumen legible del último cálculo guardado. Ej: "12 circuitos | ΔV=2.3%" */
  resumen?: string;
  /** Normativa asociada. Ej: "Pliegos RIC SEC N°01 al N°19" */
  normativa?: string;
  /** Número de elementos calculados (circuitos, tramos, elementos, etc.) */
  totalElementos?: number;
  ultimoGuardado?: string;
  ultimoGuardadoPor?: string;
  version?: number;
}

// ── Payload de un cálculo guardado ───────────────────────────────────────────
export interface Calculo<TData = unknown> {
  disciplina: DisciplinaIngenieria;
  proyectoId: string;
  organizationId: string;
  data: TData;
  estado: EstadoModuloIngenieria;
  resumen?: string;
  version: number;
  creadoEn: string;
  actualizadoEn: string;
}

// ── Paths de Firestore ────────────────────────────────────────────────────────
const colPath = (orgId: string, proyectoId: string) =>
  `organizaciones/${orgId}/proyectos/${proyectoId}/especialidades`;

const docPath = (orgId: string, proyectoId: string, disciplina: DisciplinaIngenieria) =>
  `${colPath(orgId, proyectoId)}/${disciplina}`;

// ─────────────────────────────────────────────────────────────────────────────

export class IngenieriaRepository {
  /**
   * Guarda o actualiza el cálculo completo de una disciplina.
   * Crea el documento si no existe (merge), actualiza si ya existe.
   */
  static async guardarCalculo<TData>(
    orgId: string,
    proyectoId: string,
    disciplina: DisciplinaIngenieria,
    data: TData,
    opciones?: {
      estado?: EstadoModuloIngenieria;
      resumen?: string;
      normativa?: string;
      totalElementos?: number;
      userId?: string;
    },
  ): Promise<void> {
    const ref = doc(db, docPath(orgId, proyectoId, disciplina));
    const snap = await getDoc(ref);
    const version = snap.exists() ? ((snap.data()?.version ?? 0) as number) + 1 : 1;
    const ahora = new Date().toISOString();

    const payload: Calculo<TData> = {
      disciplina,
      proyectoId,
      organizationId: orgId,
      data,
      estado: opciones?.estado ?? "en_progreso",
      resumen: opciones?.resumen,
      version,
      creadoEn: snap.exists() ? (snap.data()?.creadoEn as string) : ahora,
      actualizadoEn: ahora,
    };

    await setDoc(ref, {
      ...payload,
      _ts: serverTimestamp(),
      normativa: opciones?.normativa,
      totalElementos: opciones?.totalElementos,
      ultimoGuardado: ahora,
      ultimoGuardadoPor: opciones?.userId,
    }, { merge: true });
  }

  /**
   * Carga el cálculo guardado de una disciplina.
   * Retorna `null` si nunca se ha guardado nada.
   */
  static async cargarCalculo<TData>(
    orgId: string,
    proyectoId: string,
    disciplina: DisciplinaIngenieria,
  ): Promise<Calculo<TData> | null> {
    const ref = doc(db, docPath(orgId, proyectoId, disciplina));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as Calculo<TData>;
  }

  /**
   * Obtiene solo los metadatos (sin el payload de datos) de todas las
   * disciplinas de un proyecto. Útil para el Hub de Ingeniería.
   */
  static async getMetadataProyecto(
    orgId: string,
    proyectoId: string,
  ): Promise<Partial<Record<DisciplinaIngenieria, ModuloIngenieriaMetadata>>> {
    const disciplinas: DisciplinaIngenieria[] = [
      "electrico",
      "sanitario",
      "gas",
      "termico",
      "estructural",
      "mecanica_suelos",
      "cubicacion",
      "topografia",
      "bim",
    ];

    const resultado: Partial<Record<DisciplinaIngenieria, ModuloIngenieriaMetadata>> = {};

    await Promise.allSettled(
      disciplinas.map(async (d) => {
        const ref = doc(db, docPath(orgId, proyectoId, d));
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const raw = snap.data();
          resultado[d] = {
            disciplina: d,
            proyectoId,
            organizationId: orgId,
            estado: (raw.estado as EstadoModuloIngenieria) ?? "sin_datos",
            resumen: raw.resumen as string | undefined,
            normativa: raw.normativa as string | undefined,
            totalElementos: raw.totalElementos as number | undefined,
            ultimoGuardado: raw.ultimoGuardado as string | undefined,
            ultimoGuardadoPor: raw.ultimoGuardadoPor as string | undefined,
            version: raw.version as number | undefined,
          };
        }
      }),
    );

    return resultado;
  }

  /**
   * Marca un módulo como "aprobado" por ITO o Gerente.
   */
  static async aprobarModulo(
    orgId: string,
    proyectoId: string,
    disciplina: DisciplinaIngenieria,
    aprobadoPor: string,
  ): Promise<void> {
    const ref = doc(db, docPath(orgId, proyectoId, disciplina));
    await updateDoc(ref, {
      estado: "aprobado" satisfies EstadoModuloIngenieria,
      ultimoGuardadoPor: aprobadoPor,
      actualizadoEn: new Date().toISOString(),
      _ts: serverTimestamp(),
    });
  }
}
