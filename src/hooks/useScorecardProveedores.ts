/**
 * ObraPro Chile — Hook: useScorecardProveedores
 *
 * Trae las OC y los movimientos ENTRADA del proyecto activo, arma las
 * `RecepcionMedible` (ver `recepcionesProveedor.ts`) y calcula el scorecard
 * de cada proveedor recibido vía `rankearProveedores`.
 *
 * ── Por qué se scopea por proyecto y no por organización ────────────────────
 * `MovimientoBodega` vive en `proyectos/{proyectoId}/movimientosBodega`
 * (subcolección por proyecto — ver `bodegaRepository.ts`); no existe una
 * colección ni un índice organización-wide para leerlos todos de una vez
 * (`collectionGroup` no se usa en ningún otro punto del código para esto,
 * y las reglas de Firestore no lo habilitan). La página de Proveedores es
 * una ruta "neutra" (no cuelga de `/proyectos/{id}`), así que se sigue el
 * mismo patrón que ya usa `bodega-central/page.tsx` en ese mismo caso: tomar
 * `activeProject` de `ProjectContext` (el último proyecto visitado, cacheado
 * en localStorage). Si el usuario nunca entró a un proyecto en esta sesión,
 * `proyectoId` queda vacío y el hook no calcula nada — se expone `proyectoId`
 * para que la UI pueda avisar "elige un proyecto" en vez de mostrar un score
 * en 0 que parezca un dato real.
 */

"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useProject } from "@/contexts/ProjectContext";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { getMovimientos } from "@/lib/repositories/bodegaRepository";
import {
  rankearProveedores,
  type Scorecard,
} from "@/lib/domain/abastecimiento/scorecardProveedor";
import {
  construirRecepcionesMedibles,
  type MovimientoEntradaOC,
} from "@/lib/domain/abastecimiento/recepcionesProveedor";
import type { Proveedor } from "@/types/abastecimiento";

interface UseScorecardProveedoresReturn {
  /** Scorecard por proveedorId. Ausente = todavía no calculado (loading) o sin datos aplicables. */
  scorecards: Record<string, Scorecard>;
  loading: boolean;
  error: string | null;
  /** Proyecto sobre el que se calculó el scorecard (vacío si no hay proyecto activo). */
  proyectoId: string;
}

/**
 * Cuántos movimientos recientes del proyecto se leen para buscar entradas de
 * OC. 500 cubre holgadamente el historial de un proyecto activo sin traer la
 * colección completa; `getMovimientos` ya ordena por fecha descendente.
 */
const MOVIMIENTOS_LIMITE = 500;

export function useScorecardProveedores(
  proveedores: Proveedor[],
): UseScorecardProveedoresReturn {
  const { sesion } = useAuth();
  const { activeProject } = useProject();
  const orgId = sesion?.organizationId ?? "";
  const proyectoId = activeProject?.id ?? "";

  const [scorecards, setScorecards] = useState<Record<string, Scorecard>>({});
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const habilitado = !!orgId && !!proyectoId && proveedores.length > 0;
  const firmaProveedores = proveedores
    .map((p) => `${p.id}:${p.evaluacion ?? ""}`)
    .join("|");
  const claveCarga = habilitado
    ? `${orgId}:${proyectoId}:${firmaProveedores}`
    : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    // No hay setState síncrono acá cuando faltan precondiciones: el valor
    // efectivo cuando `!habilitado` se resuelve en el `return` del hook
    // (ver abajo), no reseteando estado dentro del efecto — evitar cascada
    // de renders (react-hooks/set-state-in-effect).
    if (!claveCarga) return;

    let vigente = true;

    Promise.all([
      getOrdenesCompra(orgId, { proyectoId }),
      getMovimientos(proyectoId, undefined, MOVIMIENTOS_LIMITE),
    ])
      .then(([ordenes, movimientos]) => {
        if (!vigente) return;

        const entradas: MovimientoEntradaOC[] = movimientos
          .filter((m) => m.tipo === "ENTRADA" && !!m.ocId)
          .map((m) => ({
            ocId: m.ocId as string,
            fecha: m.fecha.toDate(),
          }));

        const recepciones = construirRecepcionesMedibles(ordenes, entradas);
        const ranking = rankearProveedores(
          proveedores.map((p) => ({
            id: p.id,
            evaluacionManual: p.evaluacion,
          })),
          recepciones,
        );

        const porId: Record<string, Scorecard> = {};
        for (const s of ranking) porId[s.proveedorId] = s;
        setError(null);
        setScorecards(porId);
      })
      .catch((e) => {
        if (vigente) setError(mensajeErrorUsuario(e));
      })
      .finally(() => {
        if (vigente) setCargadoPara(claveCarga);
      });

    return () => {
      vigente = false;
    };
  }, [claveCarga, orgId, proyectoId, proveedores]);

  return {
    scorecards: habilitado ? scorecards : {},
    loading: habilitado && loading,
    error,
    proyectoId,
  };
}
