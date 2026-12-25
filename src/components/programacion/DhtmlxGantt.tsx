"use client";

import React, { useEffect, useRef } from "react";
import type { GanttData } from "dhtmlx-gantt";
import "dhtmlx-gantt/codebase/dhtmlxgantt.css";
// `dhtmlx-gantt` toca `window` al importarse, así que no puede entrar en el
// bundle de servidor. Antes se cargaba con `require()` dentro del efecto —
// la regla `@typescript-eslint/no-require-imports` lo prohíbe y con razón:
// `require` no existe en el módulo del navegador y, cuando Turbopack parchea
// el module scope, el fallo aparece recién en runtime, en la cara del usuario.
// `await import()` hace lo mismo (carga en el cliente, bajo demanda) sin
// romper el empaquetado.

type GanttLike = (typeof import("dhtmlx-gantt"))["gantt"];
type NodoGantt = Record<string, unknown>;

interface GanttProps {
  /** Feriados "YYYY-MM-DD": el Gantt los cuenta como días no laborables, igual que los fines de semana. */
  feriados?: readonly string[];
  tasks: {
    data: NodoGantt[];
    links: NodoGantt[];
  };
  onDataUpdated?: (
    action: string,
    entityType: string,
    id: string,
    item: NodoGantt | null,
  ) => void | Promise<void>;
}

/**
 * Carga `gantt` del módulo.
 *
 * `await import()` de un paquete CJS puede entregar el export con nombre
 * (`mod.gantt`) o anidado en `default` según cómo lo envuelva el bundler, y
 * esta diferencia no se ve hasta que el Gantt no aparece en pantalla. Se
 * aceptan ambas formas en vez de asumir una.
 */
async function cargarGantt(): Promise<GanttLike | null> {
  const modulo = await import("dhtmlx-gantt");
  const m = modulo as unknown as {
    gantt?: GanttLike;
    default?: { gantt?: GanttLike };
  };
  return m.gantt ?? m.default?.gantt ?? null;
}

export default function DhtmlxGantt({ tasks, feriados, onDataUpdated }: GanttProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const ganttRef = useRef<GanttLike | null>(null);

  // El callback se lee por ref para que el efecto de inicialización no dependa
  // de él: si el padre pasa una función nueva en cada render (lo habitual), el
  // gantt se reinicializaría entero en cada tecla.
  const onDataUpdatedRef = useRef<GanttProps["onDataUpdated"]>(undefined);
  useEffect(() => {
    onDataUpdatedRef.current = onDataUpdated;
  }, [onDataUpdated]);

  // Los feriados se leen al inicializar; no deben reiniciar el Gantt.
  const feriadosRef = useRef(feriados);

  useEffect(() => {
    if (typeof window === "undefined" || !containerRef.current) return;

    let cancelado = false;
    let destructor: { destructor?: () => void } | null = null;
    let gantt: GanttLike | null = null;

    const inicializar = async () => {
      gantt = await cargarGantt();
      if (!gantt) return;

      // El import es asíncrono: si el componente se desmontó mientras tanto
      // (o si StrictMode ejecutó el efecto dos veces), inicializar igual sería
      // un error — el contenedor ya no está montado.
      if (cancelado || !containerRef.current) return;

      // Configuration
      gantt.config.date_format = "%Y-%m-%d";
      gantt.config.drag_links = true;
      gantt.config.drag_progress = true;
      gantt.config.work_time = true; // Skip weekends
      gantt.config.skip_off_time = true;
      // Feriados de Chile como días no laborables (las barras no los cuentan).
      for (const iso of feriadosRef.current ?? []) {
        const [anio, mes, dia] = iso.split("-").map(Number);
        gantt.setWorkTime({ date: new Date(anio, mes - 1, dia), hours: false });
      }

      // Basic columns
      gantt.config.columns = [
        { name: "text", label: "Partida", tree: true, width: "*" },
        { name: "start_date", label: "Inicio", align: "center", width: 80 },
        { name: "duration", label: "Días", align: "center", width: 60 },
        { name: "holgura", label: "Holgura", align: "center", width: 70 },
        { name: "add", label: "", width: 44 },
      ];

      gantt.init(containerRef.current);
      // Los registros que llegan por props son tareas/enlaces de Gantt armados
      // en `GanttView` (`{ id, text, start_date, duration, progress }`). El
      // cast es explícito porque el tipo de la librería modela un objeto con
      // decenas de campos opcionales y el contrato real lo fija ese llamador.
      gantt.parse(tasks as unknown as GanttData);

      ganttRef.current = gantt;

      // Data Processor para sincronización bidireccional.
      //
      // El contrato de la librería es que cada manejador devuelva una promesa:
      // mientras no resuelve, el cambio queda pendiente; si rechaza, el Gantt lo
      // revierte. Antes devolvían `undefined` (fuera del contrato tipado). Con
      // `await` el padre puede persistir y el Gantt no da por guardado algo que
      // todavía se está guardando.
      destructor = gantt.createDataProcessor({
        task: {
          create: async (data) => {
            await onDataUpdatedRef.current?.(
              "create",
              "task",
              String(data?.id ?? ""),
              data as NodoGantt,
            );
          },
          update: async (data, id) => {
            await onDataUpdatedRef.current?.(
              "update",
              "task",
              String(id),
              data as NodoGantt,
            );
          },
          delete: async (id) => {
            await onDataUpdatedRef.current?.(
              "delete",
              "task",
              String(id),
              null,
            );
          },
        },
        link: {
          create: async (data) => {
            await onDataUpdatedRef.current?.(
              "create",
              "link",
              String(data?.id ?? ""),
              data as NodoGantt,
            );
          },
          update: async (data, id) => {
            await onDataUpdatedRef.current?.(
              "update",
              "link",
              String(id),
              data as NodoGantt,
            );
          },
          delete: async (id) => {
            await onDataUpdatedRef.current?.(
              "delete",
              "link",
              String(id),
              null,
            );
          },
        },
      }) as unknown as { destructor?: () => void };
    };

    void inicializar();

    return () => {
      cancelado = true;
      destructor?.destructor?.();
      gantt?.clearAll();
      ganttRef.current = null;
    };
    // `tasks` se aplica en el efecto de abajo: incluirlo acá reinicializaría el
    // gantt (y perdería zoom y posición) cada vez que cambian los datos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update tasks when props change
  useEffect(() => {
    if (ganttRef.current) {
      ganttRef.current.clearAll();
      ganttRef.current.parse(tasks as unknown as GanttData);
      ganttRef.current.render();
    }
  }, [tasks]);

  return (
    <div className="w-full h-full relative" style={{ minHeight: "500px" }}>
      <div ref={containerRef} className="absolute inset-0" />
    </div>
  );
}
