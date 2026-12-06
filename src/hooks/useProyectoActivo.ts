"use client";

/**
 * OBRAPRO CHILE — useProyectoActivo
 *
 * CONTRATO TIPADO ÚNICO del proyecto activo en todo el sistema.
 * - localStorage["obraproActiveProject"] actúa SOLO como caché de arranque.
 * - Si Firebase está disponible, se enriquece/valida contra el documento
 *   real `proyectos/{id}` (fuente de verdad) y se refresca la caché.
 * - `mandante`, `cliente` y metadatos viajan SIEMPRE en la misma estructura.
 */

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db, isFirebaseReady } from "@/lib/firebase";
import { safeGetItem, safeSetItem } from "@/lib/utils/storage";

// ---------------------------------------------------------------------------
// CONTRATO ÚNICO
// ---------------------------------------------------------------------------

export type EstadoProyecto =
  | "estudio"
  | "diseno"
  | "licitacion"
  | "construccion"
  | "recepcion"
  | "cerrado";

export interface ProyectoActivo {
  id: string;
  nombre: string;
  /** Entidad que encarga la obra (licitaciones públicas/privadas). */
  mandante?: string;
  /** Cliente comercial (puede coincidir con mandante). */
  cliente?: string;
  direccion?: string;
  comuna?: string;
  region?: string;
  /** Tipología: habitacional, comercial, industrial, infraestructura… */
  tipo?: string;
  estado?: EstadoProyecto | string;
  metadatos?: {
    creadoEn?: string;
    actualizadoEn?: string;
    creadoPor?: string;
    /** Superficie construida (m²) — referencia presupuestaria. */
    superficieM2?: number;
  };
}

/** @deprecated Alias de compatibilidad — usar ProyectoActivo. */
export type ProyectoActivoMeta = ProyectoActivo;

const LS_KEY = "obraproActiveProject";

/** Normaliza datos legados (estructura plana antigua) al contrato único. */
function normalizar(
  raw: Record<string, unknown> | null,
): ProyectoActivo | null {
  if (!raw || typeof raw.id !== "string" || typeof raw.nombre !== "string") {
    return null;
  }
  return {
    id: raw.id,
    nombre: raw.nombre,
    mandante: typeof raw.mandante === "string" ? raw.mandante : undefined,
    cliente: typeof raw.cliente === "string" ? raw.cliente : undefined,
    direccion: typeof raw.direccion === "string" ? raw.direccion : undefined,
    comuna: typeof raw.comuna === "string" ? raw.comuna : undefined,
    region: typeof raw.region === "string" ? raw.region : undefined,
    tipo: typeof raw.tipo === "string" ? raw.tipo : undefined,
    estado: typeof raw.estado === "string" ? raw.estado : undefined,
    metadatos:
      typeof raw.metadatos === "object" && raw.metadatos !== null
        ? (raw.metadatos as ProyectoActivo["metadatos"])
        : undefined,
  };
}

import { useContext } from "react";
import { useParams, usePathname } from "next/navigation";
import { ProjectContext } from "@/contexts/ProjectContext";

export function useProyectoActivo() {
  const context = useContext(ProjectContext);
  const params = useParams();

  const pathname = usePathname() ?? "";
  // Solo en /proyectos/[id]/... el `id` de la URL es un proyecto; en otras
  // rutas dinámicas (p. ej. /rrhh/trabajadores/[id]) no lo es.
  const idFromUrl =
    typeof params?.id === "string" && /(^|\/)proyectos\//.test(pathname)
      ? params.id
      : null;

  // En rutas /proyectos/[id]/... la URL manda de forma SÍNCRONA: el contexto
  // se actualiza un tick después de navegar, y en ese instante podría seguir
  // apuntando a otra obra (auditoría 2026-12: presupuesto y permisos leían y
  // guardaban en la obra equivocada). Un proyecto del contexto cuyo id no
  // coincide con la URL se trata como "aún cargando".
  const activoDelContexto = context?.activeProject ?? null;
  const proyectoActivo =
    activoDelContexto && idFromUrl && activoDelContexto.id !== idFromUrl
      ? null
      : activoDelContexto;
  const proyectoId = idFromUrl ?? proyectoActivo?.id ?? null;

  return {
    proyecto: proyectoActivo,
    proyectoActivo,
    meta: proyectoActivo, // @deprecated alias
    proyectoId,
    cargando: context ? false : true,
  };
}
