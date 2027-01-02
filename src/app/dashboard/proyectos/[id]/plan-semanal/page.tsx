"use client";

import { useEffect, useState, type DragEvent } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Hammer, KanbanSquare, Plus } from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BLoadingState } from "@/components/b2b/B2BStates";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { MobileFieldNav } from "@/components/obra/MobileFieldNav";
import { useAuth } from "@/contexts/AuthContext";
import {
  asignarResponsableTarjeta,
  crearTarjetaLean,
  getTarjetasLean,
  moverTarjetaLean,
} from "@/lib/services/leanService";
import { tareasParaVincular } from "@/lib/services/lean/avanceProgramacion";
import {
  avanceParaEstado,
  calcularResumenPlanSemanal,
  siguienteEstadoMovil,
} from "@/lib/domain/lean/ppc";
import type { EstadoTarjetaLean, TarjetaLean } from "@/types/leanTypes";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { ChecklistMovilPlanSemanal } from "./components/ChecklistMovilPlanSemanal";
import { KpisPlanSemanal } from "./components/KpisPlanSemanal";
import { ModalNuevaTareaPlanSemanal } from "./components/ModalNuevaTareaPlanSemanal";
import { TarjetaPlanSemanal } from "./components/TarjetaPlanSemanal";
import type {
  MiembroAsignable,
  NuevaTareaPlanSemanal,
  TareaGanttOpcion,
} from "./components/tipos";

const COLUMNAS: { id: EstadoTarjetaLean; titulo: string }[] = [
  { id: "POR_HACER", titulo: "Por hacer" },
  { id: "EN_CURSO", titulo: "En curso" },
  { id: "BLOQUEADA", titulo: "Bloqueada" },
  { id: "TERMINADA", titulo: "Terminada" },
];

export default function PlanSemanalPage() {
  const params = useParams();
  const projectId = params?.id as string;
  const { sesion, user } = useAuth();

  const [tarjetas, setTarjetas] = useState<TarjetaLean[]>([]);
  const [loading, setLoading] = useState(true);
  const [miembros, setMiembros] = useState<MiembroAsignable[]>([]);
  const [asignandoId, setAsignandoId] = useState<string | null>(null);
  const [mostrarModalNueva, setMostrarModalNueva] = useState(false);
  const [tareasGantt, setTareasGantt] = useState<TareaGanttOpcion[]>([]);

  useEffect(() => {
    if (!projectId) return;
    let cancelado = false;

    async function load() {
      try {
        const data = await getTarjetasLean(projectId);
        if (!cancelado) setTarjetas(data);
      } catch (error) {
        console.error("Error loading lean cards", error);
        toast.error("Error cargando tarjetas Lean.");
        if (!cancelado) setTarjetas([]);
      } finally {
        if (!cancelado) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelado = true;
    };
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    let cancelado = false;

    // Las tareas salen de la carta Gantt de Programación (o, en obras
    // antiguas, de la colección `cronograma`).
    tareasParaVincular(sesion?.organizationId ?? "", projectId)
      .then((tareas) => {
        if (cancelado) return;
        setTareasGantt(tareas);
      })
      .catch((error) => {
        console.error("Error cargando tareas de Gantt", error);
      });

    return () => {
      cancelado = true;
    };
  }, [projectId]);

  useEffect(() => {
    const usuario = user;
    if (!usuario) return;
    let cancelado = false;

    async function cargarMiembros(usuarioActual: NonNullable<typeof user>) {
      try {
        const idToken = await usuarioActual.getIdToken();
        const res = await fetch("/api/org/members", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) throw new Error("No se pudo cargar el equipo.");
        const data = (await res.json()) as {
          miembros?: Array<{
            uid: string;
            displayName: string | null;
            email: string | null;
          }>;
        };
        if (cancelado) return;
        setMiembros(
          (data.miembros ?? []).map((miembro) => ({
            uid: miembro.uid,
            nombre: miembro.displayName || miembro.email || miembro.uid,
          })),
        );
      } catch (error) {
        console.error("Error cargando miembros para asignación", error);
      }
    }

    void cargarMiembros(usuario);
    return () => {
      cancelado = true;
    };
  }, [user]);

  const handleAsignar = async (
    tarjeta: TarjetaLean,
    miembro: MiembroAsignable | null,
  ) => {
    setAsignandoId(null);
    const previo = tarjeta.asignadoA;
    setTarjetas((prev) =>
      prev.map((t) =>
        t.id === tarjeta.id
          ? {
              ...t,
              asignadoA: miembro
                ? { uid: miembro.uid, nombre: miembro.nombre }
                : undefined,
            }
          : t,
      ),
    );
    try {
      await asignarResponsableTarjeta(
        projectId,
        tarjeta.id,
        miembro ? { uid: miembro.uid, nombre: miembro.nombre } : null,
      );
    } catch (error) {
      console.error("Error asignando responsable", error);
      toast.error("No se pudo asignar el responsable.");
      setTarjetas((prev) =>
        prev.map((t) => (t.id === tarjeta.id ? { ...t, asignadoA: previo } : t)),
      );
    }
  };

  const moverTarjeta = async (
    tarjetaId: string,
    nuevoEstado: EstadoTarjetaLean,
  ) => {
    const tarjeta = tarjetas.find((t) => t.id === tarjetaId);
    if (!tarjeta || tarjeta.estado === nuevoEstado) return;

    const previousState = [...tarjetas];
    setTarjetas((prev) =>
      prev.map((t) =>
        t.id === tarjetaId
          ? {
              ...t,
              estado: nuevoEstado,
              porcentajeAvance: avanceParaEstado(nuevoEstado),
            }
          : t,
      ),
    );

    try {
      await moverTarjetaLean(
        projectId,
        tarjetaId,
        tarjeta.tareaGanttId,
        nuevoEstado,
      );
      toast.success("Tarea movida.");
    } catch (error) {
      console.error("Error moviendo tarjeta Lean", error);
      toast.error("No se pudo mover la tarea.");
      setTarjetas(previousState);
    }
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>, id: string) => {
    e.dataTransfer.setData("tarjetaId", id);
  };

  const handleDrop = (
    e: DragEvent<HTMLDivElement>,
    nuevoEstado: EstadoTarjetaLean,
  ) => {
    e.preventDefault();
    const tarjetaId = e.dataTransfer.getData("tarjetaId");
    if (tarjetaId) void moverTarjeta(tarjetaId, nuevoEstado);
  };

  const handleMobileMove = (
    tarjetaId: string,
    estadoActual: EstadoTarjetaLean,
  ) => {
    const siguiente = siguienteEstadoMovil(estadoActual);
    if (siguiente !== estadoActual) void moverTarjeta(tarjetaId, siguiente);
  };

  const crearTarjeta = async (input: NuevaTareaPlanSemanal) => {
    await crearTarjetaLean(projectId, {
      tareaGanttId: input.tareaGanttId || "sin-vincular",
      nombreTarea: input.nombreTarea.trim(),
      descripcion: input.descripcion.trim(),
      estado: "POR_HACER",
      cuadrilla: input.cuadrilla.trim() || "Sin cuadrilla",
      fechaInicioPropuesta: input.fechaInicioPropuesta,
      fechaFinPropuesta: input.fechaFinPropuesta,
      porcentajeAvance: 0,
    });
    setTarjetas(await getTarjetasLean(projectId));
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <B2BLoadingState mensaje="Cargando plan semanal" />
      </div>
    );
  }

  // PPC de la semana en curso (hora de Chile), igual que el reporte semanal.
  const resumen = calcularResumenPlanSemanal(tarjetas, fechaISOChile());

  return (
    <div className="min-h-full bg-[var(--bg-base)] pb-24">
      <div className="mx-auto w-full max-w-[1600px] p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Last Planner System"
          icono={Hammer}
          titulo="Plan semanal"
          descripcion="Gestión visual de cuadrillas, restricciones (CNC) y liberación de terreno."
          acciones={
            <B2BButton
              icon={Plus}
              tamano="lg"
              onClick={() => setMostrarModalNueva(true)}
            >
              Nueva tarea
            </B2BButton>
          }
        />

        <KpisPlanSemanal resumen={resumen} />

        <ChecklistMovilPlanSemanal
          tareas={tarjetas}
          onMover={handleMobileMove}
        />

        <div className="hidden snap-x items-start gap-4 overflow-x-auto pb-8 md:flex" tabIndex={0} role="region" aria-label="Plan semanal por día">
          {COLUMNAS.map((columna) => {
            const tareasColumna = tarjetas.filter(
              (tarea) => tarea.estado === columna.id,
            );

            return (
              <B2BPanel
                key={columna.id}
                relleno="normal"
                className="flex w-[320px] min-w-[320px] max-w-[320px] shrink-0 snap-start flex-col"
              >
                <div className="mb-4 flex items-center justify-between border-b border-[var(--border-default)] pb-4">
                  <h3 className="font-mono text-cuerpo font-bold uppercase tracking-tight text-[var(--text-primary)]">
                    {columna.titulo}
                  </h3>
                  <span className="flex h-8 w-8 items-center justify-center border border-[var(--border-default)] font-mono text-cuerpo font-bold text-[var(--text-primary)]">
                    {tareasColumna.length}
                  </span>
                </div>

                <div
                  className="min-h-[500px] flex-1 space-y-4"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(e, columna.id)}
                >
                  {tareasColumna.map((tarea) => (
                    <TarjetaPlanSemanal
                      key={tarea.id}
                      tarea={tarea}
                      miembros={miembros}
                      asignando={asignandoId === tarea.id}
                      onEditarResponsable={() => setAsignandoId(tarea.id)}
                      onCerrarResponsable={() => setAsignandoId(null)}
                      onAsignar={handleAsignar}
                      onDragStart={handleDragStart}
                    />
                  ))}

                  {tareasColumna.length === 0 && (
                    <B2BPanel
                      vacio
                      relleno="normal"
                      className="flex h-28 flex-col items-center justify-center gap-2 text-[var(--text-muted)]"
                    >
                      <KanbanSquare size={24} aria-hidden />
                      <span className="font-mono text-caption font-bold uppercase">
                        Vacío
                      </span>
                    </B2BPanel>
                  )}
                </div>
              </B2BPanel>
            );
          })}
        </div>
      </div>

      <ModalNuevaTareaPlanSemanal
        abierto={mostrarModalNueva}
        onCerrar={() => setMostrarModalNueva(false)}
        tareasGantt={tareasGantt}
        onCrear={crearTarjeta}
      />

      <MobileFieldNav projectId={projectId} />
    </div>
  );
}
