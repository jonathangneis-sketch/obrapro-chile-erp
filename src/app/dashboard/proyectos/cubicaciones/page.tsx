"use client";

import { BackLink } from "@/components/kernel/BackLink";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { vistaProyecto, type VistaProyecto } from "@/lib/domain/proyectos/vistaProyecto";
import {
  Search,
  MapPin,
  Building,
  ChevronRight,
  Ruler,
  Cuboid,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export default function CubicacionesBIMHubPage() {
  const { sesion } = useAuth();
  const router = useRouter();
  const [proyectos, setProyectos] = useState<VistaProyecto[]>([]);
  const [error, setError] = useState(false);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const orgId = sesion?.organizationId ?? null;
  const loading = orgId !== null && cargadoPara !== orgId;

  useEffect(() => {
    if (!orgId) return;
    let cancelado = false;

    const fetchData = async () => {
      try {
        const data = await ProyectoRepository.getAll();
        // Filtrar proyectos que apliquen para cubicaciones (por ahora, todos los activos o en estudio)
        // Se compara por fase: los estados llegan en MAYÚSCULA (modelo nuevo) o
        // minúscula (documentos antiguos) y la comparación literal descartaba la mitad.
        const aplicables = data
          .map((p) => vistaProyecto(p as unknown as Record<string, unknown>))
          .filter((v) => v.fase === "ejecucion" || v.fase === "estudio" || v.fase === "pausado");
        if (!cancelado) setProyectos(aplicables);
      } catch (err) {
        console.error("Error fetching proyectos", err);
        if (!cancelado) setError(true);
      } finally {
        if (!cancelado) setCargadoPara(orgId);
      }
    };
    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [orgId]);

  const filteredItems = proyectos.filter((it) => {
    return (
      contieneTexto(it.nombre, search.toLowerCase()) ||
      (it.cliente && contieneTexto(it.cliente, search.toLowerCase()))
    );
  });

  
  if (loading) {
    return (
      <div className="min-h-[50dvh] py-24 flex items-center justify-center bg-[var(--bg-base)]">
        <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[var(--bg-base)]">
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 @md:p-6 @3xl:p-8">
      {/* BACK BUTTON */}
      <div>
        <BackLink href="/dashboard/proyectos" label="Volver a Proyectos" />
      </div>

      <EncabezadoPagina
        seccion="Estudios y licitación"
        icono={Cuboid}
        titulo="Cubicaciones BIM"
        descripcion="Gestión transversal de cubicaciones extraídas de modelos BIM (IFC/Revit) para licitaciones y control de avance de obras activas."
      />

      {error && (
        <div role="alert" className="border border-[var(--status-error)] p-4 text-sm text-[var(--status-error)]">
          No se pudieron cargar los proyectos. Recarga la página para reintentar.
        </div>
      )}

      <div>
        {/* BÚSQUEDA */}
        <div className="flex flex-col @2xl:flex-row gap-4 mb-8">
          <div className="relative flex-1 min-w-0">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              size={18}
            />
            <input aria-label="Buscar por nombre de obra o mandante..."
              type="text"
              placeholder="Buscar por nombre de obra o mandante..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-12 pl-12 pr-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl text-[14px] font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-info)_20%,transparent)] transition-colors shadow-sm"
            />
          </div>
        </div>

        {/* LISTADO DE PROYECTOS */}
        <div className="grid grid-cols-1 @2xl:grid-cols-2 @5xl:grid-cols-3 gap-6">
          {filteredItems.map((proyecto) => (
            <motion.div
              key={proyecto.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="group relative flex flex-col min-w-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-none p-6 hover:border-[color-mix(in_srgb,var(--status-info)_50%,transparent)] hover:shadow-md transition-colors cursor-pointer"
              onClick={() => router.push(`/dashboard/proyectos/${proyecto.id}/cubicacion`)}
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)] text-[10px] font-bold uppercase tracking-wider">
                  <Cuboid size={12} /> Cubicación
                </div>
                <div className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border",
                  proyecto.fase === "ejecucion" 
                    ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                    : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                )}>
                  {proyecto.etiquetaFase}
                </div>
              </div>

              <h3 className="text-[16px] font-bold text-[var(--text-primary)] leading-tight mb-3 line-clamp-2 break-words">
                {proyecto.nombre}
              </h3>

              <div className="space-y-2 mt-auto pt-4 pr-10 border-t border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--text-muted)]">
                  <Building size={14} className="text-[var(--text-muted)] shrink-0" />
                  <span className="truncate">{proyecto.cliente || "Sin mandante"}</span>
                </div>
                <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--text-muted)]">
                  <MapPin size={14} className="text-[var(--text-muted)] shrink-0" />
                  <span className="truncate">
                    {[proyecto.comuna, proyecto.region].filter(Boolean).join(", ") || "Ubicación no especificada"}
                  </span>
                </div>
              </div>

              <div className="absolute right-6 bottom-6 w-8 h-8 rounded-full bg-[var(--bg-base)] flex items-center justify-center text-[var(--text-muted)] group-hover:bg-[var(--primary)] group-hover:text-[var(--bg-surface)] transition-colors">
                <ChevronRight size={16} strokeWidth={2.5} />
              </div>
            </motion.div>
          ))}
          
          {filteredItems.length === 0 && (
            <div className="col-span-full min-h-40 p-4 text-center border-2 border-dashed border-[var(--border-subtle)] rounded-none flex flex-col items-center justify-center text-[var(--text-muted)] gap-2">
              <Ruler size={24} className="opacity-50" />
              <p className="text-[13px] font-medium">No se encontraron proyectos para cubicación BIM.</p>
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  );
}
