"use client";

import React, { useEffect, useRef } from "react";
import type { GanttData } from "dhtmlx-gantt";
import "dhtmlx-gantt/codebase/dhtmlxgantt.css";
import { isoLocal } from "@/lib/domain/programacion/edicion";
import { CONFIG_ESCALA, type EscalaGantt } from "./escalaGantt";
// `dhtmlx-gantt` toca `window` al importarse, así que no puede entrar en el
// bundle de servidor. Antes se cargaba con `require()` dentro del efecto —
// la regla `@typescript-eslint/no-require-imports` lo prohíbe y con razón:
// `require` no existe en el módulo del navegador y, cuando Turbopack parchea
// el module scope, el fallo aparece recién en runtime, en la cara del usuario.
// `await import()` hace lo mismo (carga en el cliente, bajo demanda) sin
// romper el empaquetado.

/** Fondo de días no laborables y, en modo oscuro, los colores de la app en vez del blanco de la librería. */
const ESTILOS_GANTT = `
.obrapro-no-laborable{background:var(--bg-elevated)}
:root.dark,:root[data-theme="graphite"],:root[data-mode="dark"]{
  --dhx-gantt-base-colors-background:var(--bg-surface);
  --dhx-gantt-base-colors-background-alt:var(--bg-elevated);
  --dhx-gantt-base-colors-text-base:var(--text-primary);
  --dhx-gantt-base-colors-text-light:var(--text-secondary);
  --dhx-gantt-base-colors-border:var(--border-default);
  --dhx-gantt-base-colors-border-light:var(--border-subtle);
  --dhx-gantt-base-colors-select:var(--bg-elevated);
  --dhx-gantt-base-colors-hover-color:var(--bg-elevated);
  --dhx-gantt-base-colors-icons:var(--text-secondary);
}`;

type GanttLike = (typeof import("dhtmlx-gantt"))["gantt"];
type NodoGantt = Record<string, unknown>;

interface GanttProps {
  escala?: EscalaGantt;
  /**
   * ¿El día "YYYY-MM-DD" se trabaja? Solo pinta el fondo: la edición Community no
   * trae calendario laboral, así que las barras llegan con sus fechas ya
   * calculadas (`start_date` y `end_date` exclusivo).
   */
  esLaborable: (iso: string) => boolean;
  /** Durante la simulación el Gantt se mira pero no se arrastra. */
  soloLectura?: boolean;
  /** Devuelve el motivo para rechazar un enlace, o null si se puede crear. */
  validarEnlace?: (origen: string, destino: string) => string | null;
  onEditarTarea?: (id: string) => void;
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

function aplicarEscala(gantt: GanttLike, escala: EscalaGantt) {
  gantt.config.scales = CONFIG_ESCALA[escala].scales as typeof gantt.config.scales;
  gantt.config.min_column_width = CONFIG_ESCALA[escala].anchoColumna;
}

/** Refresca los datos conservando la posición de la vista. */
function cargarDatos(gantt: GanttLike, tasks: GanttProps["tasks"], soloLectura: boolean) {
  const vista = gantt.getScrollState();
  gantt.config.readonly = soloLectura;
  // Sin margen, la escala termina con la última barra y no deja correrla más allá.
  const fechas = tasks.data.flatMap((t) => [String(t.start_date), String(t.end_date)]).sort();
  if (fechas.length > 0) {
    const [desde, hasta] = [fechas[0], fechas[fechas.length - 1]].map((f) => new Date(`${f}T00:00:00`));
    gantt.config.start_date = gantt.date.add(desde, -3, "day");
    gantt.config.end_date = gantt.date.add(hasta, 30, "day");
  }
  gantt.clearAll();
  // dhtmlx modifica lo que recibe (convierte las fechas a Date): se le da una copia.
  gantt.parse({
    data: tasks.data.map((t) => ({ ...t })),
    links: tasks.links.map((l) => ({ ...l })),
  } as unknown as GanttData);
  gantt.scrollTo(vista.x, vista.y);
}

export default function DhtmlxGantt({
  escala = "dia",
  tasks,
  esLaborable,
  soloLectura = false,
  validarEnlace,
  onEditarTarea,
  onDataUpdated,
}: GanttProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const ganttRef = useRef<GanttLike | null>(null);

  // Las propiedades se leen por ref para que el efecto de inicialización no
  // dependa de ellas: si el padre pasa funciones nuevas en cada render (lo
  // habitual), el gantt se reinicializaría entero en cada tecla.
  const propsRef = useRef({ escala, tasks, soloLectura, esLaborable, validarEnlace, onEditarTarea, onDataUpdated });
  useEffect(() => {
    propsRef.current = { escala, tasks, soloLectura, esLaborable, validarEnlace, onEditarTarea, onDataUpdated };
  });

  useEffect(() => {
    if (typeof window === "undefined" || !containerRef.current) return;

    let cancelado = false;
    let destructor: { destructor?: () => void } | null = null;
    let gantt: GanttLike | null = null;
    const eventos: string[] = [];

    const inicializar = async () => {
      gantt = await cargarGantt();
      if (!gantt) return;

      // El import es asíncrono: si el componente se desmontó mientras tanto
      // (o si StrictMode ejecutó el efecto dos veces), inicializar igual sería
      // un error — el contenedor ya no está montado.
      if (cancelado || !containerRef.current) return;

      const g = gantt;
      g.i18n.setLocale("es");
      g.config.date_format = "%Y-%m-%d";
      g.config.drag_links = true;
      g.config.drag_progress = true;
      // El formulario propio de dhtmlx cuenta días corridos y sus altas y bajas no
      // se guardaban: se edita en el panel de ObraPro.
      g.config.details_on_dblclick = false;
      g.config.details_on_create = false;
      g.config.scale_height = 50;
      aplicarEscala(g, propsRef.current.escala);
      // Al arrastrar se avanza de a un día en cualquier escala, no de a una semana o un mes.
      g.config.round_dnd_dates = false;
      g.config.time_step = 24 * 60;
      // Sombrea sábados, domingos y feriados, como Microsoft Project.
      g.templates.timeline_cell_class = (_tarea, fecha) => {
        const iso = propsRef.current.escala === "dia" ? isoLocal(fecha) : null;
        return iso && !propsRef.current.esLaborable(iso) ? "obrapro-no-laborable" : "";
      };

      // En semanas y meses las barras son cortas: el nombre va al lado, no cortado adentro.
      const alLado = () => propsRef.current.escala !== "dia";
      g.templates.task_text = (_i, _f, t) => (alLado() ? "" : String(t.text ?? ""));
      g.templates.rightside_text = (_i, _f, t) => (alLado() ? String(t.text ?? "") : "");

      // En pantallas angostas la lista deja espacio a las barras.
      const angosta = containerRef.current.clientWidth < 640;
      const columna = (name: string, label: string, width: number) => ({ name, label, align: "center" as const, width });
      g.config.grid_width = angosta ? 200 : 540;
      g.config.columns = [
        { name: "text", label: "Tarea", width: "*", min_width: 90 },
        ...(angosta
          ? [columna("termino", "Término", 105)]
          : [
              columna("inicio", "Inicio", 108),
              columna("termino", "Término", 108),
              columna("dias", "Días", 45),
              columna("holgura", "Holgura", 65),
              columna("variacion", "Var.", 45),
            ]),
      ];

      eventos.push(
        g.attachEvent("onBeforeLinkAdd", (_id: string | number, enlace: { source: unknown; target: unknown }) =>
          !propsRef.current.validarEnlace?.(String(enlace.source), String(enlace.target))),
        g.attachEvent("onTaskDblClick", (id: string | number) => {
          if (id !== null && id !== undefined) propsRef.current.onEditarTarea?.(String(id));
          return false;
        }),
        g.attachEvent("onTaskClick", (id: string | number, e: Event) => {
          if ((e?.target as HTMLElement | null)?.closest?.(".gantt_grid_data")) {
            propsRef.current.onEditarTarea?.(String(id));
          }
          return true;
        }),
      );

      g.init(containerRef.current);
      // Los registros que llegan por props son tareas/enlaces de Gantt armados
      // en `GanttView`. El cast es explícito porque el tipo de la librería modela
      // un objeto con decenas de campos opcionales y el contrato real lo fija ese
      // llamador. Se leen por ref: pudieron cambiar mientras cargaba el módulo.
      cargarDatos(g, propsRef.current.tasks, propsRef.current.soloLectura);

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
            await propsRef.current.onDataUpdated?.(
              "create",
              "task",
              String(data?.id ?? ""),
              data as NodoGantt,
            );
          },
          update: async (data, id) => {
            await propsRef.current.onDataUpdated?.(
              "update",
              "task",
              String(id),
              // `data` trae las fechas como texto y con el término recalculado: se
              // leen de la tarea que está en pantalla.
              (g.isTaskExists(id) ? g.getTask(id) : data) as NodoGantt,
            );
          },
          delete: async (id) => {
            await propsRef.current.onDataUpdated?.(
              "delete",
              "task",
              String(id),
              null,
            );
          },
        },
        link: {
          create: async (data) => {
            await propsRef.current.onDataUpdated?.(
              "create",
              "link",
              String(data?.id ?? ""),
              data as NodoGantt,
            );
          },
          update: async (data, id) => {
            await propsRef.current.onDataUpdated?.(
              "update",
              "link",
              String(id),
              data as NodoGantt,
            );
          },
          delete: async (id) => {
            await propsRef.current.onDataUpdated?.(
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
      for (const id of eventos) gantt?.detachEvent(id);
      destructor?.destructor?.();
      gantt?.clearAll();
      ganttRef.current = null;
    };
    // `tasks` se aplica en el efecto de abajo: incluirlo acá reinicializaría el
    // gantt (y perdería zoom y posición) cada vez que cambian los datos.
  }, []);

  // Update tasks when props change
  useEffect(() => {
    if (ganttRef.current) cargarDatos(ganttRef.current, tasks, soloLectura);
  }, [tasks, soloLectura]);

  useEffect(() => {
    const g = ganttRef.current;
    if (!g) return;
    aplicarEscala(g, escala);
    g.render();
  }, [escala]);

  return (
    <div className="w-full h-full relative" style={{ minHeight: "500px" }}>
      <style>{ESTILOS_GANTT}</style>
      <div ref={containerRef} className="absolute inset-0" />
    </div>
  );
}
