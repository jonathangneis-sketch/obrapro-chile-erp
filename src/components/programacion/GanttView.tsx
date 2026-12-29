"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useGanttSimulator } from "@/hooks/useGanttSimulator";
import { Download, ListTodo } from "lucide-react";
import { toast } from "sonner";
import { B2BConfirmModal } from "@/components/b2b";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import {
  aplicarAvanceDesdePartidas,
  nodosDesdePartidas,
} from "@/lib/domain/programacion/planificador";
import { esDiaHabil } from "@/lib/domain/programacion/calendarioChile";
import {
  agregarVinculo,
  aplicarBarra,
  avancePorDuracion,
  creaCiclo,
  eliminarTarea,
  isoLocal,
  nuevaTarea,
  quitarVinculo,
  tipoDesdeDhtmlx,
  variacionTermino,
} from "@/lib/domain/programacion/edicion";
import { cronogramaAMspdi } from "@/lib/export/cronogramaMspdi";
import { FERIADOS_NACIONALES } from "@/lib/utils/vacaciones";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { BarraProgramacion } from "./BarraProgramacion";
import { datosGantt } from "./datosGantt";
import { EditorTarea } from "./EditorTarea";
import { HudImpactoAtraso, ResumenCronograma, SimuladorAtraso } from "./ResumenCronograma";
import dynamic from "next/dynamic";

const GanttChart = dynamic(() => import("./DhtmlxGantt"), { ssr: false });

type PartidaVista = { id: string; codigo?: string; descripcion?: string; avancePct?: number };

/** Lo que se pide confirmar antes de hacerlo. */
type Confirmacion = "importar" | "lineaBase" | { eliminar: string } | null;

export default function GanttView({ projectId }: { projectId: string }) {
  const [importing, setImporting] = useState(false);
  const [partidas, setPartidas] = useState<PartidaVista[]>([]);
  const [editando, setEditando] = useState<{ tarea: NodoGantt; esNueva: boolean } | null>(null);
  const [confirmacion, setConfirmacion] = useState<Confirmacion>(null);

  const {
    tareas,
    plan,
    loading,
    guardarTareas,
    scheduleGuardarTareas,
    semanaLaboral,
    cambiarSemanaLaboral,
    lineaBase,
    fijarLineaBase,
    simularAtraso,
    modoSimulacion,
    impactoEstimado,
    confirmarReplanificacion,
    activarSimulacion,
    cancelarSimulacion,
  } = useGanttSimulator(projectId);

  const handleImportarItemizado = async () => {
    setImporting(true);
    try {
      const partidas = await presupuestoMaestroService.listPartidas(projectId);
      if (!partidas || partidas.length === 0) {
        toast.error(
          "El presupuesto está vacío. Importa desde cubicaciones primero.",
        );
        return;
      }

      // Borrador: una tarea por partida, en cadena, con 1 día por tarea. El
      // presupuesto no trae plazos, así que no se calculan duraciones.
      const nuevasTareas: NodoGantt[] = nodosDesdePartidas(partidas, { semana: semanaLaboral });

      await guardarTareas(
        nuevasTareas,
        `Importación desde Presupuesto (${nuevasTareas.length} partidas)`,
        // La línea base era de las tareas anteriores.
        { lineaBase: null },
      );
      toast.success(
        `${nuevasTareas.length} partidas importadas como borrador, con 1 día cada una y en el orden del presupuesto. Pon los días y las dependencias reales.`,
      );
    } catch {
      toast.error("Error al importar desde Presupuesto Maestro.");
    } finally {
      setImporting(false);
    }
  };

  // El parte diario suma metrado a las partidas: la tarea muestra ese avance.
  useEffect(() => {
    let cancelado = false;
    void presupuestoMaestroService
      .listPartidas(projectId)
      .then((lista) => {
        if (!cancelado) {
          setPartidas(
            lista.map((p) => ({ id: p.id, codigo: p.codigo, descripcion: p.descripcion, avancePct: p.avancePct })),
          );
        }
      })
      .catch(() => {
        // Sin acceso al presupuesto el Gantt sigue mostrando el avance guardado.
      });
    return () => {
      cancelado = true;
    };
  }, [projectId]);

  const tareasActivas = useMemo(
    () => aplicarAvanceDesdePartidas(tareas || [], partidas),
    [tareas, partidas],
  );

  const partidaPorId = useMemo(() => new Map(partidas.map((p) => [p.id, p])), [partidas]);
  const nombreDe = useCallback(
    (t: NodoGantt) => {
      const p = partidaPorId.get(t.partidaId);
      return (
        t.nombre ||
        (p?.descripcion ? [p.codigo, p.descripcion].filter(Boolean).join(" ") : "") ||
        t.partidaId ||
        t.tareaId
      );
    },
    [partidaPorId],
  );

  // En simulación se dibuja el cronograma con el atraso ya aplicado.
  const displayTareas =
    modoSimulacion && impactoEstimado ? impactoEstimado.tareasResultantes : tareasActivas;

  const duracionesEstimadas = tareasActivas.filter((t) => t.duracionEstimada).length;
  const enlacesSupuestos = tareasActivas.reduce(
    (n, t) => n + (t.vinculos ?? []).filter((v) => v.supuesto).length,
    0,
  );
  const variacion = useMemo(
    () => (lineaBase ? variacionTermino(tareasActivas, lineaBase, semanaLaboral) : null),
    [lineaBase, tareasActivas, semanaLaboral],
  );

  const hayCiclo = plan.ciclo.length > 0;
  const ganttData = useMemo(
    () => datosGantt(displayTareas, { nombreDe, hayCiclo, variacion: variacion?.porTarea ?? null }),
    [displayTareas, nombreDe, hayCiclo, variacion],
  );

  const validarEnlace = (origen: string, destino: string): string | null => {
    const motivo = creaCiclo(tareasActivas, origen, destino)
      ? "Ese enlace cerraría un círculo entre las tareas."
      : tareasActivas.find((t) => t.tareaId === destino)?.predecesoras?.includes(origen)
        ? "Esas tareas ya están enlazadas."
        : null;
    if (motivo) toast.error(motivo);
    return motivo;
  };

  const handleGanttDataUpdate = (
    action: string,
    entityType: string,
    id: string,
    rawItem: unknown,
  ) => {
    if (modoSimulacion) return;
    const item = (rawItem && typeof rawItem === "object" ? rawItem : {}) as {
      progress?: number;
      start_date?: unknown;
      end_date?: unknown;
      source?: unknown;
      target?: unknown;
      type?: unknown;
    };
    let nuevasTareas: NodoGantt[] | null = null;

    if (entityType === "task" && action === "update") {
      const inicio = item.start_date instanceof Date ? isoLocal(item.start_date) : null;
      const finExclusivo = item.end_date instanceof Date ? isoLocal(item.end_date) : null;
      nuevasTareas = tareasActivas.map((t) => {
        if (t.tareaId !== id) return t;
        const movida = inicio && finExclusivo ? aplicarBarra(t, { inicio, finExclusivo }, semanaLaboral) : t;
        return typeof item.progress === "number"
          ? { ...movida, avanceReal: Math.round(item.progress * 100) }
          : movida;
      });
    } else if (entityType === "link" && action === "delete") {
      // dhtmlx solo entrega el id del enlace borrado.
      const enlace = ganttData.links.find((l) => l.id === id);
      if (enlace) nuevasTareas = quitarVinculo(tareasActivas, enlace.source, enlace.target);
    } else if (entityType === "link" && action === "create") {
      const origen = String(item.source ?? "");
      const destino = String(item.target ?? "");
      if (origen && destino && !creaCiclo(tareasActivas, origen, destino)) {
        nuevasTareas = agregarVinculo(tareasActivas, origen, destino, tipoDesdeDhtmlx(item.type));
      }
    }

    if (nuevasTareas) scheduleGuardarTareas(nuevasTareas, "Actualización manual desde Gantt");
  };

  const abrirNueva = () =>
    setEditando({ esNueva: true, tarea: nuevaTarea(tareas, plan.inicioISO ?? fechaISOChile()) });

  const abrirTarea = (id: string) => {
    const tarea = modoSimulacion ? undefined : tareasActivas.find((t) => t.tareaId === id);
    if (tarea) setEditando({ tarea, esNueva: false });
  };

  const guardarEdicion = (t: NodoGantt) => {
    const existe = tareasActivas.some((x) => x.tareaId === t.tareaId);
    scheduleGuardarTareas(
      existe ? tareasActivas.map((x) => (x.tareaId === t.tareaId ? t : x)) : [...tareasActivas, t],
      existe ? "Edición de tarea" : "Tarea agregada",
    );
    setEditando(null);
  };

  const confirmar = async () => {
    const accion = confirmacion;
    if (accion === "importar") await handleImportarItemizado();
    else if (accion === "lineaBase") await handleLineaBase();
    else if (accion) {
      scheduleGuardarTareas(eliminarTarea(tareasActivas, accion.eliminar), "Tarea eliminada");
      setEditando(null);
    }
    setConfirmacion(null);
  };

  const handleLineaBase = async () => {
    try {
      await fijarLineaBase();
      toast.success("Línea base fijada con las fechas de hoy.");
    } catch {
      toast.error("No se pudo fijar la línea base.");
    }
  };

  const handleExportar = () => {
    try {
      const xml = cronogramaAMspdi({
        nombreObra: "Cronograma ObraPro",
        tareas: tareasActivas,
        semana: semanaLaboral,
        feriados: FERIADOS_NACIONALES,
        nombreDe,
      });
      const url = URL.createObjectURL(new Blob([xml], { type: "application/xml" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `cronograma-${fechaISOChile()}.xml`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("No se pudo exportar: revisa que no haya dependencias circulares.");
    }
  };

  const pedirImportacion = () => {
    if (tareas.length > 0) setConfirmacion("importar");
    else void handleImportarItemizado();
  };

  const TEXTO_CONFIRMACION =
    confirmacion === "importar"
      ? {
          titulo: "Reemplazar el cronograma",
          mensaje: `Se reemplazarán las ${tareas.length} tareas actuales, con sus días, dependencias y línea base, por un borrador del presupuesto.`,
          boton: "Reemplazar",
        }
      : confirmacion === "lineaBase"
        ? {
            titulo: "Cambiar la línea base",
            mensaje: "La línea base anterior se reemplaza por las fechas actuales.",
            boton: "Cambiar",
          }
        : {
            titulo: "Eliminar tarea",
            mensaje: "Se borra la tarea y sus dependencias.",
            boton: "Eliminar",
          };

  const handleGuardarRealidad = async () => {
    try {
      await confirmarReplanificacion();
      toast.success("Replanificación guardada.");
    } catch {
      toast.error("Error al guardar la nueva programación.");
    }
  };

  return (
    <div
      className="flex flex-col h-full"
      style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      <BarraProgramacion
        simulando={modoSimulacion}
        sinTareas={tareas.length === 0}
        hayCiclo={hayCiclo}
        cargando={loading}
        importando={importing}
        puedeConfirmar={impactoEstimado !== null}
        onImportar={pedirImportacion}
        onAgregar={abrirNueva}
        onLineaBase={() => (lineaBase ? setConfirmacion("lineaBase") : void handleLineaBase())}
        onExportar={handleExportar}
        onSimular={activarSimulacion}
        onDescartar={cancelarSimulacion}
        onConfirmar={() => void handleGuardarRealidad()}
      />

      {!loading && tareasActivas.length > 0 && (
        <ResumenCronograma
          plan={plan}
          totalTareas={tareasActivas.length}
          duracionesEstimadas={duracionesEstimadas}
          enlacesSupuestos={enlacesSupuestos}
          avancePct={avancePorDuracion(tareasActivas)}
          semanaLaboral={semanaLaboral}
          onCambiarSemana={modoSimulacion ? undefined : cambiarSemanaLaboral}
          lineaBase={lineaBase && variacion ? { fijadaEl: lineaBase.fijadaEl, variacion: variacion.obra } : null}
        />
      )}

      {modoSimulacion && (
        <SimuladorAtraso
          tareas={tareasActivas.map((t) => ({ id: t.tareaId, nombre: nombreDe(t) }))}
          onSimular={simularAtraso}
        />
      )}

      {/* Workspace Gantt */}
      <div className="flex-1 w-full bg-[var(--bg-surface)] relative">
        {loading ? (
          <div className="flex items-center justify-center h-full min-h-[50dvh] text-[var(--text-muted)] font-mono">
            Cargando Gantt...
          </div>
        ) : displayTareas.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[50dvh] gap-4 px-4 py-12 text-center">
            <ListTodo size={48} className="text-[var(--text-muted)]" />
            <p className="text-lg font-bold">Sin tareas programadas</p>
            <button
              onClick={pedirImportacion}
              disabled={importing}
              className="flex items-center gap-2 px-6 py-3 rounded bg-[var(--text-primary)] text-[var(--bg-surface)] font-bold"
            >
              <Download size={18} />
              {importing ? "Importando..." : "Importar Presupuesto Maestro"}
            </button>
          </div>
        ) : (
          <GanttChart
            tasks={ganttData}
            esLaborable={(iso) => esDiaHabil(iso, semanaLaboral)}
            soloLectura={modoSimulacion}
            validarEnlace={validarEnlace}
            onEditarTarea={abrirTarea}
            onDataUpdated={handleGanttDataUpdate}
          />
        )}
      </div>

      {modoSimulacion && impactoEstimado && (
        <HudImpactoAtraso impacto={impactoEstimado} />
      )}

      {editando && (
        <EditorTarea
          key={editando.tarea.tareaId}
          tarea={editando.tarea}
          tareas={tareasActivas}
          nombreDe={nombreDe}
          avanceDesdePartes={(partidaPorId.get(editando.tarea.partidaId)?.avancePct ?? 0) > 0}
          esNueva={editando.esNueva}
          onCerrar={() => setEditando(null)}
          onGuardar={guardarEdicion}
          onEliminar={(eliminar) => setConfirmacion({ eliminar })}
        />
      )}

      <B2BConfirmModal
        abierto={confirmacion !== null}
        onCerrar={() => setConfirmacion(null)}
        onConfirmar={confirmar}
        titulo={TEXTO_CONFIRMACION.titulo}
        mensaje={TEXTO_CONFIRMACION.mensaje}
        textoConfirmar={TEXTO_CONFIRMACION.boton}
        cargando={importing}
      />
    </div>
  );
}
