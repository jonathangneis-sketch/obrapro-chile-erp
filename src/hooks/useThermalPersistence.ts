"use client";

/**
 * ObraPro Chile — useThermalPersistence
 *
 * Conecta el store en memoria del calculador térmico (`useThermalStore`,
 * Zustand) con la misma persistencia de proyecto que ya usan Gas, Sanitaria y
 * Eléctrica: `estadoHerramientaService` → Firestore, en
 * `proyectos/{projectId}/herramientas/termico-proyecto`.
 *
 * Por qué este hook existe en vez de reescribir el store con
 * `useEstadoHerramienta`:
 *   MemoriaTermica.tsx consume ~25 acciones del store (capas, secciones,
 *   reordenamiento). Reescribir esa superficie es un refactor grande y sin
 *   build local no se puede verificar. Este hook deja intacta esa API y
 *   sincroniza por fuera — guardando en la MISMA ubicación de Firestore y con
 *   el MISMO HerramientaId que el resto de las especialidades. La arquitectura
 *   de datos queda uniforme aunque la plomería de React difiera.
 *
 * Qué se persiste: solo los INPUTS (comuna, zona térmica, PDA, elementos).
 * `resultado` es derivado — se recalcula con `calcular()`, no se guarda.
 *
 * Además corrige un segundo problema del store: al ser global, arrastraba los
 * datos de un proyecto al siguiente. Acá el estado se resetea al cambiar de
 * `projectId` antes de hidratar el que corresponde.
 */

import { useEffect, useRef, useState } from "react";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import { useThermalStore } from "@/hooks/useThermalStore";
import { safeGetItem, safeSetItem } from "@/lib/utils/storage";
import type {
  ElementoTermico,
  ZonaTermicaLetra,
} from "@/lib/domain/thermal/types";

const HERRAMIENTA = "termico-proyecto" as const;
const DEBOUNCE_MS = 800;

export interface TermicoProyectoEstado {
  comuna: string;
  zonaTermica: ZonaTermicaLetra;
  isPDA: boolean;
  elementos: ElementoTermico[];
}

function backupKey(projectId: string): string {
  return `obrapro_backup_${projectId}_${HERRAMIENTA}`;
}

function limpiarBackup(projectId: string): void {
  try {
    localStorage.removeItem(backupKey(projectId));
  } catch {
    /* SSR o storage bloqueado */
  }
}

export function useThermalPersistence(projectId?: string) {
  const [cargando, setCargando] = useState<boolean>(Boolean(projectId));
  const [guardando, setGuardando] = useState(false);

  // Ajuste de estado en render al cambiar de proyecto (patrón recomendado por
  // React). Evita hacerlo dentro del efecto, que provocaría renders en cascada
  // — la regla react-hooks/set-state-in-effect del proyecto lo prohíbe.
  const [proyectoAnterior, setProyectoAnterior] = useState(projectId);
  if (proyectoAnterior !== projectId) {
    setProyectoAnterior(projectId);
    setCargando(Boolean(projectId));
  }

  // Solo se guarda después de que terminó la hidratación inicial: si no, la
  // propia carga dispararía un guardado y pisaría los datos buenos.
  const listoParaGuardar = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Carga + hidratación ───────────────────────────────────────────────────
  useEffect(() => {
    if (!projectId) return;

    let cancelado = false;
    listoParaGuardar.current = false;

    // Reset sincrónico: evita que los datos del proyecto anterior queden
    // visibles (y se guarden) mientras se carga el nuevo.
    useThermalStore.getState().reset();

    // Paracaídas: un backup local más nuevo que Firestore gana (mismo criterio
    // que useEstadoHerramienta).
    const backup = safeGetItem<TermicoProyectoEstado | null>(
      backupKey(projectId),
      null,
    );

    estadoHerramientaService
      .cargar<TermicoProyectoEstado>(projectId, HERRAMIENTA)
      .then(({ estado }) => {
        if (cancelado) return;
        const data = backup ?? estado?.data ?? null;
        if (!data) return; // proyecto nuevo: quedan los valores por defecto

        useThermalStore.setState({
          comuna: data.comuna,
          zonaTermica: data.zonaTermica,
          isPDA: data.isPDA,
          elementos: data.elementos,
          resultado: null,
        });

        // Si lo que rescatamos vino del paracaídas, subirlo a Firestore.
        if (backup) {
          void estadoHerramientaService
            .guardar(
              projectId,
              HERRAMIENTA,
              backup,
              "Rescate de seguridad (backup local)",
            )
            .then(() => limpiarBackup(projectId))
            .catch((error) =>
              console.error("[useThermalPersistence] Rescate falló:", error),
            );
        }
      })
      .catch((error) =>
        console.error("[useThermalPersistence] Error cargando:", error),
      )
      .finally(() => {
        if (cancelado) return;
        setCargando(false);
        listoParaGuardar.current = true;
      });

    return () => {
      cancelado = true;
      listoParaGuardar.current = false;
    };
  }, [projectId]);

  // ── Autoguardado debounced ────────────────────────────────────────────────
  useEffect(() => {
    if (!projectId) return;

    const unsubscribe = useThermalStore.subscribe((state, prev) => {
      if (!listoParaGuardar.current) return;

      const huboCambioDeInput =
        state.comuna !== prev.comuna ||
        state.zonaTermica !== prev.zonaTermica ||
        state.isPDA !== prev.isPDA ||
        state.elementos !== prev.elementos;

      if (!huboCambioDeInput) return; // `resultado` cambiando no gatilla guardado

      const data: TermicoProyectoEstado = {
        comuna: state.comuna,
        zonaTermica: state.zonaTermica,
        isPDA: state.isPDA,
        elementos: state.elementos,
      };

      // Paracaídas inmediato — cubre cierre de pestaña antes del debounce.
      safeSetItem(backupKey(projectId), data);

      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        setGuardando(true);
        try {
          await estadoHerramientaService.guardar(
            projectId,
            HERRAMIENTA,
            data,
            "Actualización de memoria térmica",
          );
          limpiarBackup(projectId);
        } catch (error) {
          console.error("[useThermalPersistence] Error guardando:", error);
        } finally {
          setGuardando(false);
        }
      }, DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [projectId]);

  return { cargando, guardando };
}
