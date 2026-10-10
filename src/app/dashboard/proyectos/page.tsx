"use client";

import React, { useEffect, useState } from "react";
import {
  FolderOpen,
  Plus,
  MapPin,
  Archive,
  CheckCircle,
  HardHat,
  ShieldCheck,
  AlertTriangle,
  ClipboardList,
  KanbanSquare,
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { Proyecto } from "@/lib/domain/proyectos/models";
import { faseDeProyecto } from "@/lib/domain/proyectos/vistaProyecto";

export default function ProyectosHubPage() {
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);

  useEffect(() => {
    let cancelado = false;
    ProyectoRepository.getAll()
      .then((p) => {
        if (!cancelado) setProyectos(p);
      })
      .catch((err) => {
        console.error("Error cargando proyectos", err);
        if (!cancelado) setErrorCarga(true);
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const fases = proyectos.map((p) => faseDeProyecto(p));
  const activasCount = fases.filter((f) => f === "ejecucion").length;
  const recepcionCount = fases.filter((f) => f === "recepcion").length;
  // KPI de ejemplo para operaciones reales (alertas, retrasos, etc.)
  const alertasCount = 0; // Podría venir de inspecciones o atrasos

  const cifra = (n: number) => (cargando || errorCarga ? "—" : String(n));

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-6 border-b border-[var(--border-subtle)] pb-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--border-default)] mb-4 rounded-md shadow-sm">
              <span className="w-2 h-2 bg-[var(--status-warning)] rounded-full animate-pulse" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                Control de Ejecución
              </p>
            </div>

            <h1 className="text-3xl @xl:text-4xl @3xl:text-5xl font-bold text-[var(--text-primary)] tracking-tight break-words">
              Dirección de Proyectos
            </h1>
            <p className="text-[14px] text-[var(--text-muted)] mt-3 max-w-2xl leading-relaxed">
              Hub de Operaciones. Administra la ejecución física, avance
              financiero, gestión documental y calidad de todas las obras en
              terreno.
            </p>
          </div>
        </div>

        {errorCarga && (
          <div
            role="alert"
            className="border border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] px-4 py-3 text-[12px] font-mono text-[var(--text-primary)] rounded-lg"
          >
            No se pudieron cargar los proyectos. Recarga la página para
            reintentar.
          </div>
        )}

        {/* ── ROW 2: Métricas (KPIs) ── */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-4">
          {/* Obras Activas */}
          <div className="bg-[var(--bg-base)] border border-[var(--border-subtle)] p-6 rounded-xl flex flex-col justify-between gap-4 transition-all duration-300 hover:border-[var(--border-strong)] shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                <KanbanSquare size={14} /> En Ejecución
              </span>
              <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-[color-mix(in_srgb,var(--status-success)_15%,transparent)] text-[10px] font-bold text-[var(--status-success)] rounded-md">
                <span className="w-1.5 h-1.5 bg-[var(--status-success)] rounded-full" />{" "}
                Activas
              </div>
            </div>
            <div className="text-4xl font-black text-[var(--text-primary)] tracking-tight">
              {cifra(activasCount)}
            </div>
          </div>

          {/* Alertas Críticas (Reemplaza a En Estudio) */}
          <div className="bg-[var(--bg-base)] border border-[var(--border-subtle)] p-6 rounded-xl flex flex-col justify-between gap-4 transition-all duration-300 hover:border-[var(--border-strong)] shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                <AlertTriangle size={14} /> Alertas de Terreno
              </span>
            </div>
            <div className="flex items-end gap-3">
              <div className="text-4xl font-black text-[var(--text-primary)] tracking-tight">
                {cifra(alertasCount)}
              </div>
              <div className="text-[12px] font-medium text-[var(--text-muted)] mb-1 pb-0.5">
                RDI sin respuesta
              </div>
            </div>
          </div>

          {/* Cierres */}
          <div className="bg-[var(--bg-base)] border border-[var(--border-subtle)] p-6 rounded-xl flex flex-col justify-between gap-4 transition-all duration-300 hover:border-[var(--border-strong)] shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-2">
                <CheckCircle size={14} /> En Recepción
              </span>
            </div>
            <div className="flex items-end gap-3">
              <div className="text-4xl font-black text-[var(--text-primary)] tracking-tight">
                {cifra(recepcionCount)}
              </div>
              <div className="text-[12px] font-medium text-[var(--text-muted)] mb-1 pb-0.5">
                Obras finalizando
              </div>
            </div>
          </div>
        </div>

        {/* ── ROW 3: Módulos del Sistema ── */}
        <div className="mt-8">
          <div className="flex items-center gap-3 mb-6">
            <h2 className="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-widest flex-1">
              Administración de Portafolio
            </h2>
          </div>

          <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-6">
            {/* Gestión de Portafolio */}
            <PremiumModuleCard
              title="Portafolio de Obras"
              icon={<FolderOpen size={20} strokeWidth={1.5} />}
              links={[
                {
                  label: "Directorio de Proyectos",
                  href: "/dashboard/proyectos/portafolio",
                  icon: <FolderOpen size={16} strokeWidth={1.5} />,
                  badge: cifra(activasCount),
                },
                {
                  label: "Mapa Georreferenciado",
                  href: "/dashboard/proyectos/mapa",
                  icon: <MapPin size={16} strokeWidth={1.5} />,
                },
                {
                  label: "Crear Nuevo Proyecto",
                  href: "/dashboard/proyectos/nuevo",
                  icon: <Plus size={16} strokeWidth={1.5} />,
                },
              ]}
            />

            {/* Supervisión y Alertas Globales */}
            <PremiumModuleCard
              title="Supervisión Global"
              icon={<AlertTriangle size={20} strokeWidth={1.5} />}
              links={[
                {
                  label: "Alertas de Retraso",
                  href: "/dashboard/proyectos/alertas/retrasos",
                  icon: <KanbanSquare size={16} strokeWidth={1.5} />,
                },
                {
                  label: "RDI y Pendientes Críticos",
                  href: "/dashboard/proyectos/alertas/rdi",
                  icon: <AlertTriangle size={16} strokeWidth={1.5} />,
                },
                {
                  label: "Incidentes SSOMA Globales",
                  href: "/dashboard/proyectos/alertas/ssoma",
                  icon: <ShieldCheck size={16} strokeWidth={1.5} />,
                },
              ]}
            />

            {/* Consolidado Operativo */}
            <PremiumModuleCard
              title="Consolidado Operativo"
              icon={<ClipboardList size={20} strokeWidth={1.5} />}
              links={[
                {
                  label: "Control de Avance Global",
                  href: "/dashboard/proyectos/reportes/avance",
                  icon: <KanbanSquare size={16} strokeWidth={1.5} />,
                  badge: "BI",
                },
                {
                  label: "Asignación de Maquinaria",
                  href: "/dashboard/proyectos/recursos",
                  icon: <HardHat size={16} strokeWidth={1.5} />,
                },
                {
                  label: "Rentabilidad Consolidada",
                  href: "/dashboard/proyectos/reportes/financiero",
                  icon: <ClipboardList size={16} strokeWidth={1.5} />,
                  badge: "Pro",
                },
              ]}
            />

            {/* Cierre y Archivo Histórico */}
            <PremiumModuleCard
              title="Cierre y Archivo"
              icon={<Archive size={20} strokeWidth={1.5} />}
              links={[
                {
                  label: "Obras en Recepción",
                  href: "/dashboard/proyectos/cierre",
                  icon: <CheckCircle size={16} strokeWidth={1.5} />,
                  badge: cifra(recepcionCount),
                },
                {
                  label: "Archivo Histórico",
                  href: "/dashboard/proyectos/historico",
                  icon: <Archive size={16} strokeWidth={1.5} />,
                },
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
