"use client";

import React, { useEffect, useState } from "react";
import {
  FolderOpen,
  Plus,
  Calculator,
  MapPin,
  Archive,
  CheckCircle,
  Activity,
  HardHat,
  Ruler,
  ShoppingCart,
  Users,
  Truck,
  ClipboardCheck,
  ShieldCheck
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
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

  // Cálculos reales desde la BD. `faseDeProyecto` entiende tanto el estado del
  // modelo de dominio (ACTIVO) como el legado ("activo"/"ejecucion").
  const fases = proyectos.map((p) => faseDeProyecto(p));
  const activasCount = fases.filter((f) => f === "ejecucion").length;
  const enEstudioCount = fases.filter((f) => f === "estudio").length;
  const recepcionCount = fases.filter((f) => f === "recepcion").length;
  // Mientras carga (o si falló) no se muestran ceros que parezcan dato.
  const cifra = (n: number) => (cargando || errorCarga ? "—" : String(n));

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-[var(--primary)]" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Hub de Operaciones
              </p>
            </div>
            
            <h1 className="text-3xl @xl:text-4xl @3xl:text-5xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight break-words">
              Dirección de Proyectos
            </h1>
            <p className="text-sm font-mono text-[var(--text-primary)] mt-4 max-w-2xl leading-relaxed">
              Centro de comando de la organización. Administra el ciclo de vida completo de cada obra, desde la licitación hasta la entrega final y post-venta.
            </p>
          </div>
        </div>

        {errorCarga && (
          <div role="alert" className="border border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] px-4 py-3 text-[12px] font-mono text-[var(--text-primary)]">
            No se pudieron cargar los proyectos. Recarga la página para reintentar.
          </div>
        )}

        {/* ── ROW 2: Métricas (KPIs) ── */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-4">
          
          {/* Obras Activas */}
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-wrap items-center justify-between gap-4 group hover:bg-[var(--text-primary)] transition-colors duration-300">
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2 group-hover:text-[var(--text-muted)]">
                <HardHat size={14} /> Obras Activas
              </span>
              <div className="text-4xl font-mono font-black text-[var(--text-primary)] group-hover:text-[var(--bg-surface)]">{cifra(activasCount)}</div>
            </div>
            <div className="flex flex-col items-end gap-2 text-right">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--text-muted)]">
                Estado
              </span>
              <div className="inline-flex items-center gap-2 px-2 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] text-[10px] font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--primary)] group-hover:border-[var(--primary)] group-hover:text-[var(--bg-surface)] transition-colors">
                <span className="w-1.5 h-1.5 bg-[var(--status-success)] animate-pulse" /> En vivo
              </div>
            </div>
          </div>

          {/* Licitaciones en Estudio */}
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-col justify-center gap-2 group hover:bg-[var(--text-primary)] transition-colors duration-300">
            <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--text-muted)]">En Estudio</span>
            <div className="inline-flex items-center gap-2 px-3 py-2 bg-[var(--bg-base)] border border-[var(--text-primary)] text-xs font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--bg-surface)] group-hover:text-[var(--text-primary)] transition-colors w-fit">
              <Calculator size={14} /> {cifra(enEstudioCount)} {enEstudioCount === 1 ? "Estudio" : "Estudios"}
            </div>
          </div>
          
          {/* Cierres */}
          <div className="bg-[var(--ink)] border border-[var(--text-primary)] p-6 flex items-center gap-6 min-w-0 @xl:col-span-2 @4xl:col-span-1">
            <div className="text-5xl font-mono font-black text-[var(--bg-surface)]">{cifra(recepcionCount)}</div>
            <div className="flex flex-col">
              <span className="text-[11px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-wider">
                En Recepción
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
                Obras finalizando
              </span>
            </div>
          </div>
        </div>

        {/* ── ROW 3: Módulos del Sistema ── */}
        <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-4 @xl:p-6 @5xl:p-8 mt-4">
          <div className="flex items-center gap-3 mb-6">
            <span className="text-xl font-mono font-black text-[var(--text-primary)]">
              03
            </span>
            <h2 className="text-sm font-mono font-bold text-[var(--text-primary)] uppercase tracking-widest flex-1">
              GESTIÓN OPERATIVA
            </h2>
          </div>
          
          <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-6">
            {/* Ejecución (Ambar) */}
            <PremiumModuleCard
              title="Ejecución de Obras"
              icon={<HardHat size={22} />}
              themeColor="amber"
              links={[
                { label: "Portafolio de Obras", href: "/dashboard/proyectos/portafolio", icon: <FolderOpen size={18} />, badge: cifra(activasCount) },
                { label: "Nuevo Proyecto", href: "/dashboard/proyectos/nuevo", icon: <Plus size={18} /> },
                { label: "Mapa Georreferenciado", href: "/dashboard/proyectos/mapa", icon: <MapPin size={18} /> },
              ]}
            />

            {/* Estudios y Licitación (Azul) */}
            <PremiumModuleCard
              title="Estudios y Licitación"
              icon={<Calculator size={22} />}
              themeColor="blue"
              links={[
                { label: "Presupuestos de Estudio", href: "/dashboard/proyectos/estudio", icon: <Calculator size={18} /> },
                { label: "Cubicaciones", href: "/dashboard/proyectos/cubicaciones", icon: <Ruler size={18} />, badge: "BIM" },
              ]}
            />

            {/* Cierre y Archivo (Gris/Rojo) */}
            <PremiumModuleCard
              title="Cierre y Recepciones"
              icon={<Archive size={22} />}
              themeColor="gray"
              links={[
                { label: "Proyectos en Cierre", href: "/dashboard/proyectos/cierre", icon: <CheckCircle size={18} />, badge: cifra(recepcionCount) },
                { label: "Archivo Histórico", href: "/dashboard/proyectos/historico", icon: <Archive size={18} /> },
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
