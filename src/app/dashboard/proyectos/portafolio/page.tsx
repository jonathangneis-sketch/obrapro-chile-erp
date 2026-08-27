"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import {
  Plus,
  Search,
  MapPin,
  Building,
  ChevronRight,
  Activity,
  Clock,
  Briefcase,
  BarChart,
  FolderOpen,
  CalendarCheck,
  Trophy,
  ChevronLeft,
  AlertOctagon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface Proyecto {
  id: string;
  nombre: string;
  tipo: string;
  cliente: string;
  direccion: string;
  comuna: string;
  region: string;
  presupuestoTotal: number;
  fechaInicio: string;
  fechaTermino: string;
  estado: string;
  avance: number;
  organizationId: string;
}

export default function MisProyectosPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<Proyecto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const docs = await ProyectoRepository.getAll();
        
        const mappedDocs: Proyecto[] = docs.map(d => {
          let legacyEstado = "activo";
          if (d.estado === "EN_ESTUDIO") legacyEstado = "licitacion";
          if (d.estado === "ACTIVO" || d.estado === "ADJUDICADO") legacyEstado = "ejecucion";
          if (d.estado === "PAUSADO") legacyEstado = "pausado";
          if (d.estado === "RECEPCION") legacyEstado = "recepcion";
          
          return {
            id: d.id,
            nombre: d.nombre,
            tipo: d.tipoContrato || "OBRA",
            cliente: d.mandante || "No especificado",
            direccion: d.ubicacion?.direccion || "",
            comuna: d.ubicacion?.comuna || "",
            region: d.ubicacion?.region || "",
            presupuestoTotal: d.presupuestoVenta || 0,
            fechaInicio: d.fechaInicio || "",
            fechaTermino: d.fechaEntregaEstimada || "",
            estado: legacyEstado,
            avance: (d as any).avance || 0,
            organizationId: d.organizationId || "",
          };
        });

        const activeDocs = mappedDocs.filter(
          (d) => d.estado === "activo" || d.estado === "pausado" || d.estado === "ejecucion" || d.estado === "licitacion" || d.estado === "recepcion"
        );
        activeDocs.sort(
          (a, b) =>
            new Date((b.fechaInicio as string) || 0).getTime() -
            new Date((a.fechaInicio as string) || 0).getTime(),
        );
        setItems(activeDocs);
      } catch (error) {
        console.error("Error fetching proyectos", error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const filteredItems = items.filter((it) => {
    const matchSearch =
      it.nombre?.toLowerCase().includes(search.toLowerCase()) ||
      it.cliente?.toLowerCase().includes(search.toLowerCase());
    
    const matchEstado = filtroEstado === "todos" ? true : it.estado === filtroEstado;
    return matchSearch && matchEstado;
  });

  // KPIs
  const totalActivos = items.filter((i) => i.estado === "activo" || i.estado === "ejecucion").length;
  const presupuestoTotal = items.reduce(
    (acc, curr) => acc + (curr.presupuestoTotal || 0),
    0,
  );
  const avancePromedio =
    items.length > 0
      ? items.reduce((acc, curr) => acc + (curr.avance || 0), 0) / items.length
      : 0;

  const formatCLP = (val: number) =>
    val.toLocaleString("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    });

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)]/50 flex justify-center items-center">
        <div className="w-5 h-5 border-2 border-[var(--border-subtle)] border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  const getStatusBadge = (estado: string) => {
    const baseClasses = "px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide flex items-center gap-1.5 border";
    switch (estado) {
      case "licitacion":
        return <span className={cn(baseClasses, "bg-blue-50 text-blue-700 border-blue-200")}><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Estudio</span>;
      case "ejecucion":
      case "activo":
        return <span className={cn(baseClasses, "bg-emerald-50 text-emerald-700 border-emerald-200")}><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Ejecución</span>;
      case "pausado":
        return <span className={cn(baseClasses, "bg-amber-50 text-amber-700 border-amber-200")}><span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Detenido</span>;
      default:
        return <span className={cn(baseClasses, "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]")}><span className="w-1.5 h-1.5 rounded-full bg-[var(--bg-elevated)]" /> {estado || "Borrador"}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-32 font-sans selection:bg-blue-100">
      
      {/* ── TOP NAV / BREADCRUMB ── */}
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <Link href="/dashboard/proyectos" className="hover:text-[var(--text-primary)] transition-colors flex items-center gap-1">
              <ChevronLeft size={16} /> Volver a Proyectos
            </Link>
          </div>
          <Link
            href="/dashboard/proyectos/nuevo"
            className="flex items-center gap-2 bg-[var(--bg-surface)] text-white px-4 py-1.5 rounded-md text-xs font-semibold hover:bg-[var(--bg-surface)] transition-colors shadow-sm"
          >
            <Plus size={14} />
            Crear Proyecto
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-10 px-6">
        
        {/* HEADER */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-1">
            Portafolio de Obras
          </h1>
          <p className="text-[var(--text-secondary)] text-sm">
            Monitor consolidado de rendimiento financiero y progreso operativo.
          </p>
        </div>

        {/* KPIs SUPERIORES */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {/* KPI 1 */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 rounded-xl shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Building size={16} className="text-[var(--text-muted)]" />
              <p className="text-xs text-[var(--text-secondary)] font-semibold uppercase tracking-wider">Obras Activas</p>
            </div>
            <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">{totalActivos}</p>
          </div>

          {/* KPI 2 */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 rounded-xl shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <BarChart size={16} className="text-[var(--text-muted)]" />
              <p className="text-xs text-[var(--text-secondary)] font-semibold uppercase tracking-wider">Backlog Financiero</p>
            </div>
            <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">{formatCLP(presupuestoTotal)}</p>
          </div>

          {/* KPI 3 */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-5 rounded-xl shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Activity size={16} className="text-[var(--text-muted)]" />
              <p className="text-xs text-[var(--text-secondary)] font-semibold uppercase tracking-wider">Avance Promedio</p>
            </div>
            <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">{avancePromedio.toFixed(1)}%</p>
          </div>
        </div>

        {/* FILTROS Y BUSQUEDA */}
        <div className="flex flex-col md:flex-row gap-3 mb-6">
          <div className="relative w-full md:w-[400px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Buscar por nombre, cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-9 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] outline-none transition-shadow shadow-sm"
            />
          </div>
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="w-full md:w-48 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 px-3 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] outline-none transition-shadow shadow-sm"
          >
            <option value="todos">Todos los estados</option>
            <option value="ejecucion">En Ejecución</option>
            <option value="licitacion">En Licitación</option>
            <option value="pausado">Detenidos</option>
          </select>
        </div>

        {/* LISTADO DE PROYECTOS (ESTILO TABLA EN GRID) */}
        {filteredItems.length === 0 ? (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] border-dashed rounded-xl p-12 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-12 h-12 rounded-full bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-center mb-4">
              <FolderOpen size={20} className="text-[var(--text-muted)]" />
            </div>
            <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1">No se encontraron proyectos</h3>
            <p className="text-[var(--text-secondary)] text-sm max-w-sm mb-6">
              {items.length === 0
                ? "Aún no tienes proyectos registrados en el portafolio. Comienza creando tu primera obra."
                : "No hay resultados para tu búsqueda actual."}
            </p>
            {items.length === 0 && (
              <Link href="/dashboard/proyectos/nuevo" className="bg-[var(--bg-surface)] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[var(--bg-surface)] transition-colors shadow-sm">
                Crear Proyecto
              </Link>
            )}
          </div>
        ) : (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden shadow-sm">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/80 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              <div className="col-span-5 md:col-span-4">Proyecto</div>
              <div className="col-span-3 hidden md:block">Cliente</div>
              <div className="col-span-3 hidden md:block">Presupuesto</div>
              <div className="col-span-3">Progreso</div>
              <div className="col-span-4 md:col-span-2 text-right">Estado</div>
            </div>
            
            {/* Table Rows */}
            <div className="divide-y divide-[var(--border-subtle)]">
              {filteredItems.map((item) => (
                <Link
                  key={item.id}
                  href={`/dashboard/proyectos/${item.id}/resumen`}
                  className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-[var(--bg-base)] transition-colors group"
                >
                  <div className="col-span-5 md:col-span-4">
                    <p className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-blue-600 transition-colors truncate">
                      {item.nombre || "Proyecto Sin Nombre"}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-1.5 truncate flex items-center gap-1.5">
                      <MapPin size={12} className="text-[var(--text-muted)]" /> {[item.comuna, item.region].filter(Boolean).join(", ") || "Ubicación no definida"}
                    </p>
                  </div>
                  
                  <div className="col-span-3 hidden md:flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                    <Briefcase size={14} className="text-[var(--text-muted)]" />
                    <span className="truncate">{item.cliente || "No especificado"}</span>
                  </div>
                  
                  <div className="col-span-3 hidden md:block text-sm text-[var(--text-primary)] font-medium">
                    {formatCLP(item.presupuestoTotal)}
                  </div>

                  <div className="col-span-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[var(--text-primary)] w-8">{item.avance || 0}%</span>
                      <div className="h-2 w-full max-w-[80px] bg-[var(--bg-elevated)] rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-blue-500 rounded-full"
                          style={{ width: `${item.avance || 0}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="col-span-4 md:col-span-2 flex justify-end">
                    {getStatusBadge(item.estado)}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
