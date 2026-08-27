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

export default function ProyectosHubPage() {
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);

  useEffect(() => {
    ProyectoRepository.getAll().then(setProyectos).catch(console.error);
  }, []);

  // Cálculos reales desde la BD
  const activasCount = proyectos.filter(p => p.estado === "ACTIVO").length;
  const enEstudioCount = proyectos.filter(p => p.estado === "EN_ESTUDIO").length;
  const recepcionCount = proyectos.filter(p => p.estado === "RECEPCION").length;

  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505]">
      
      {/* Ethereal Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1000px] h-[500px] opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-amber-500/20 via-transparent to-transparent blur-3xl rounded-full" />
      </div>

      <div className="max-w-[1400px] mx-auto w-full relative z-10 space-y-12">
        {/* Header */}
        <div className="flex flex-col gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Hub de Operaciones
              </p>
            </div>
            
            <h1 className="text-5xl md:text-6xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter">
              Dirección de Proyectos
            </h1>
            <p className="text-base text-zinc-500 dark:text-zinc-400 mt-4 max-w-2xl leading-relaxed font-medium">
              Centro de comando de la organización. Administra el ciclo de vida completo de cada obra, desde la licitación hasta la entrega final y post-venta.
            </p>
          </div>

          {/* Top KPI Cards row - Premium Nested Architecture (Conectado a la BD) */}
          <div className="flex flex-wrap gap-4 items-stretch mt-4">
            
            {/* Obras Activas */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex gap-8 items-center h-full">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <HardHat size={12} /> Obras Activas
                  </span>
                  <div className="text-2xl font-black text-zinc-800 dark:text-zinc-100">{activasCount}</div>
                </div>
                <div className="w-[1px] h-12 bg-black/[0.05] dark:bg-white/[0.05]" />
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Activity size={12} /> Estado Conexión
                  </span>
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    En vivo
                  </div>
                </div>
              </div>
            </div>

            {/* Licitaciones en Estudio */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex flex-col justify-center gap-1.5 h-full">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">En Estudio</span>
                <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-md border border-blue-500/20">
                  <Calculator size={14} /> {enEstudioCount} Licitaciones
                </div>
              </div>
            </div>
            
            {/* Cierres */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex items-center gap-4 h-full">
                <div className="text-3xl font-black text-rose-500">{recepcionCount}</div>
                <div className="flex flex-col text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  <span>En Recepción</span>
                  <span>Obras finalizando</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bento Grid */}
        <BentoGrid className="max-w-none items-start">
          <BentoGridItem colSpan={4} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            
            {/* Ejecución (Ambar) */}
            <PremiumModuleCard
              title="Ejecución de Obras"
              icon={<HardHat size={22} />}
              themeColor="amber"
              links={[
                { label: "Portafolio de Obras", href: "/dashboard/proyectos/portafolio", icon: <FolderOpen size={18} />, badge: activasCount.toString() },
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
                { label: "Proyectos en Cierre", href: "/dashboard/proyectos/cierre", icon: <CheckCircle size={18} />, badge: recepcionCount.toString() },
                { label: "Archivo Histórico", href: "/dashboard/proyectos/historico", icon: <Archive size={18} /> },
              ]}
            />

          </BentoGridItem>
        </BentoGrid>
      </div>
    </div>
  );
}
