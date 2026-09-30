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
  Activity,
  Briefcase,
  BarChart,
  FolderOpen,
  ChevronLeft,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  B2BHeader,
  B2BButton,
  B2BTable,
  B2BTableHeader,
  B2BTableBody,
  B2BTableRow,
  B2BInput,
  B2BSelect,
} from "@/components/b2b";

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
      <div className="min-h-screen bg-[var(--bg-base)] flex justify-center items-center">
        <div className="w-5 h-5 border-2 border-[var(--border-subtle)] border-t-[#050505] rounded-none animate-spin" />
      </div>
    );
  }

  const getStatusBadge = (estado: string) => {
    const baseClasses = "px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-widest border";
    switch (estado) {
      case "licitacion":
        return <span className={cn(baseClasses, "bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--text-primary)]")}>ESTUDIO</span>;
      case "ejecucion":
      case "activo":
        return <span className={cn(baseClasses, "bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)]")}>EJECUCIÓN</span>;
      case "pausado":
        return <span className={cn(baseClasses, "bg-[var(--bg-base)] text-[var(--text-muted)] border-[var(--border-default)]")}>DETENIDO</span>;
      default:
        return <span className={cn(baseClasses, "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--text-primary)]")}>{estado || "BORRADOR"}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pb-32">
      <div className="max-w-7xl mx-auto pt-10 px-6 space-y-8">
        
        {/* HEADER */}
        <B2BHeader 
          title="PORTAFOLIO DE OBRAS" 
          subtitle="Monitor consolidado de rendimiento financiero y progreso operativo." 
        >
          <Link href="/dashboard/proyectos/nuevo">
            <B2BButton icon={Plus}>CREAR PROYECTO</B2BButton>
          </Link>
        </B2BHeader>

        {/* KPIs SUPERIORES */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border-t border-l border-[var(--text-primary)] bg-[var(--bg-surface)]">
          {/* KPI 1 */}
          <div className="border-r border-b border-[var(--text-primary)] p-6">
            <div className="flex items-center gap-2 mb-2">
              <Building size={14} className="text-[var(--text-primary)]" />
              <p className="text-[10px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">OBRAS ACTIVAS</p>
            </div>
            <p className="text-3xl font-mono font-black text-[var(--text-primary)] tracking-tight">{totalActivos}</p>
          </div>

          {/* KPI 2 */}
          <div className="border-r border-b border-[var(--text-primary)] p-6">
            <div className="flex items-center gap-2 mb-2">
              <BarChart size={14} className="text-[var(--text-primary)]" />
              <p className="text-[10px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">BACKLOG FINANCIERO</p>
            </div>
            <p className="text-3xl font-mono font-black text-[var(--text-primary)] tracking-tight">{formatCLP(presupuestoTotal)}</p>
          </div>

          {/* KPI 3 */}
          <div className="border-r border-b border-[var(--text-primary)] p-6">
            <div className="flex items-center gap-2 mb-2">
              <Activity size={14} className="text-[var(--text-primary)]" />
              <p className="text-[10px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">AVANCE PROMEDIO</p>
            </div>
            <p className="text-3xl font-mono font-black text-[var(--text-primary)] tracking-tight">{avancePromedio.toFixed(1)}%</p>
          </div>
        </div>

        {/* FILTROS Y BUSQUEDA */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="w-full md:w-[400px]">
            <B2BInput 
              icon={Search}
              type="text"
              placeholder="BUSCAR POR NOMBRE O CLIENTE..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-full md:w-48">
            <B2BSelect
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
            >
              <option value="todos">TODOS LOS ESTADOS</option>
              <option value="ejecucion">EN EJECUCIÓN</option>
              <option value="licitacion">EN LICITACIÓN</option>
              <option value="pausado">DETENIDOS</option>
            </B2BSelect>
          </div>
        </div>

        {/* LISTADO DE PROYECTOS */}
        {filteredItems.length === 0 ? (
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-12 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 border border-[var(--text-primary)] bg-[var(--bg-elevated)] flex items-center justify-center mb-4">
              <FolderOpen size={20} className="text-[var(--text-primary)]" />
            </div>
            <h3 className="text-[11px] font-mono font-bold text-[var(--text-primary)] uppercase tracking-widest mb-1">NO SE ENCONTRARON PROYECTOS</h3>
            <p className="text-[11px] font-mono text-[var(--text-muted)] max-w-sm mb-6 uppercase">
              {items.length === 0
                ? "AÚN NO TIENES PROYECTOS REGISTRADOS EN EL PORTAFOLIO. COMIENZA CREANDO TU PRIMERA OBRA."
                : "NO HAY RESULTADOS PARA TU BÚSQUEDA ACTUAL."}
            </p>
            {items.length === 0 && (
              <Link href="/dashboard/proyectos/nuevo">
                <B2BButton>CREAR PROYECTO</B2BButton>
              </Link>
            )}
          </div>
        ) : (
          <B2BTable>
            <B2BTableHeader>
              <div className="col-span-5 md:col-span-4">PROYECTO</div>
              <div className="col-span-3 hidden md:block">CLIENTE</div>
              <div className="col-span-3 hidden md:block">PRESUPUESTO</div>
              <div className="col-span-3">PROGRESO</div>
              <div className="col-span-4 md:col-span-2 text-right">ESTADO</div>
            </B2BTableHeader>
            
            <B2BTableBody>
              {filteredItems.map((item) => (
                <Link
                  key={item.id}
                  href={`/dashboard/proyectos/${item.id}/resumen`}
                  className="block group"
                >
                  <B2BTableRow className="grid-cols-12">
                    <div className="col-span-12 lg:col-span-4">
                      <p className="text-[13px] font-mono font-bold text-[var(--text-primary)] group-hover:underline uppercase tracking-wide truncate">
                        {item.nombre || "PROYECTO SIN NOMBRE"}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--text-muted)] mt-1 truncate flex items-center gap-1.5 uppercase">
                        <MapPin size={12} className="text-[var(--text-primary)]" /> {[item.comuna, item.region].filter(Boolean).join(", ") || "UBICACIÓN NO DEFINIDA"}
                      </p>
                    </div>
                    
                    <div className="hidden lg:flex lg:col-span-3 items-center gap-2 text-[11px] font-mono text-[var(--text-primary)] uppercase">
                      <Briefcase size={14} className="text-[var(--text-muted)]" />
                      <span className="truncate">{item.cliente || "NO ESPECIFICADO"}</span>
                    </div>
                    
                    <div className="hidden lg:flex lg:col-span-2 items-center text-[11px] font-mono font-bold text-[var(--text-primary)]">
                      {formatCLP(item.presupuestoTotal)}
                    </div>

                    <div className="col-span-12 lg:col-span-2 flex items-center gap-3">
                      <span className="text-[11px] font-mono font-bold text-[var(--text-primary)] w-8">{item.avance || 0}%</span>
                      <div className="h-1.5 w-full max-w-[80px] bg-[var(--border-subtle)] overflow-hidden">
                        <div 
                          className="h-full bg-[var(--text-primary)]"
                          style={{ width: `${item.avance || 0}%` }}
                        />
                      </div>
                    </div>

                    <div className="col-span-12 lg:col-span-1 flex lg:justify-end mt-2 lg:mt-0">
                      {getStatusBadge(item.estado)}
                    </div>
                  </B2BTableRow>
                </Link>
              ))}
            </B2BTableBody>
          </B2BTable>
        )}
      </div>
    </div>
  );
}
