"use client";
import { toast } from "sonner";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import {
  vistaProyecto,
  presupuestoEnCLP,
  esCarteraContratada,
  ETIQUETA_FASE,
  type FaseProyecto,
} from "@/lib/domain/proyectos/vistaProyecto";
import { calcularAvancesFisicos } from "@/lib/services/proyectoAvanceService";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";
import { formatCLPCompacto, formatMoneda, formatPorcentaje } from "@/lib/utils/formatoMoneda";
import {
  Plus,
  Search,
  MapPin,
  Building,
  Activity,
  Briefcase,
  BarChart,
  FolderOpen,
} from "lucide-react";
import Link from "next/link";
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
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

interface ItemPortafolio {
  id: string;
  nombre: string;
  cliente: string;
  comuna: string;
  region: string;
  fase: FaseProyecto;
  moneda: "CLP" | "UF";
  /** En la moneda nativa del proyecto. */
  presupuesto: number;
  /** En pesos (UF convertida con el valor del día). */
  presupuestoCLP: number;
  fechaInicio: string;
  /** 0–100, o null si no hay partidas con avance ni valor guardado. */
  avance: number | null;
  /** Obra de ejemplo: se lista con su rótulo, pero no suma a los indicadores. */
  esEjemplo: boolean;
}

/** Terminados y archivados: no consumen cupo del plan y solo se ven con el filtro "Archivados". */
const FASES_ARCHIVADAS: FaseProyecto[] = ["finalizado", "historico"];

export default function MisProyectosPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<ItemPortafolio[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState(false);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");

  const orgId = sesion?.organizationId;
  const isGuest = esSesionInvitada(user);
  const claveCarga = !isGuest && orgId ? orgId : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga) return;

    let cancelado = false;
    const fetchData = async () => {
      try {
        const docs = await ProyectoRepository.getAll();
        const vistas = docs
          .map((d) => vistaProyecto(d as unknown as Record<string, unknown>));

        let valorUF = 0;
        if (vistas.some((v) => v.moneda === "UF")) {
          try {
            valorUF = (await obtenerIndicadoresChile()).uf;
          } catch {
            valorUF = 0;
          }
        }

        // El avance real vive en las partidas del presupuesto, no en el documento.
        const avances = await calcularAvancesFisicos(
          vistas.filter((v) => v.fase === "ejecucion" || v.fase === "recepcion").map((v) => v.id),
        );

        const mapped: ItemPortafolio[] = vistas.map((v) => ({
          id: v.id,
          nombre: v.nombre,
          cliente: v.cliente,
          comuna: v.comuna,
          region: v.region,
          fase: v.fase,
          moneda: v.moneda,
          presupuesto: v.presupuesto,
          presupuestoCLP: presupuestoEnCLP(v, valorUF),
          fechaInicio: v.fechaInicio,
          avance: avances.get(v.id) ?? v.avanceDoc,
          esEjemplo: v.esEjemplo,
        }));
        mapped.sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio));
        if (!cancelado) setItems(mapped);
      } catch (error) {
        console.error("Error fetching proyectos", error);
        if (!cancelado) {
          setErrorCarga(true);
          toast.error("No se pudieron cargar los proyectos. Recarga la página para reintentar.");
        }
      } finally {
        if (!cancelado) setCargadoPara(claveCarga);
      }
    };
    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  const q = search.trim().toLowerCase();
  const filteredItems = items.filter((it) => {
    const matchSearch =
      !q || contieneTexto(it.nombre, q) || contieneTexto(it.cliente, q);
    const archivado = FASES_ARCHIVADAS.includes(it.fase);
    const matchEstado =
      filtroEstado === "todos"
        ? !archivado
        : filtroEstado === "archivados"
          ? archivado
          : it.fase === filtroEstado;
    return matchSearch && matchEstado;
  });

  // KPIs — cartera = obras contratadas (un estudio aún no es backlog).
  // La obra de ejemplo (datos ficticios) no suma a cartera, conteo ni avance.
  const reales = items.filter((i) => !i.esEjemplo);
  const enEjecucion = reales.filter((i) => i.fase === "ejecucion");
  const totalActivos = enEjecucion.length;
  const carteraContratada = reales
    .filter((i) => esCarteraContratada(i.fase))
    .reduce((acc, curr) => acc + curr.presupuestoCLP, 0);
  const conAvance = enEjecucion.filter((i) => i.avance !== null && i.presupuestoCLP > 0);
  const pesoAvance = conAvance.reduce((a, i) => a + i.presupuestoCLP, 0);
  const avancePromedio =
    pesoAvance > 0
      ? conAvance.reduce((a, i) => a + (i.avance as number) * i.presupuestoCLP, 0) / pesoAvance
      : null;

  if (loading) {
    return (
      <div className="min-h-[50dvh] bg-[var(--bg-base)] flex justify-center items-center py-24">
        <div className="w-5 h-5 border-2 border-[var(--border-subtle)] border-t-[var(--text-primary)] rounded-full animate-spin" />
      </div>
    );
  }

  const getStatusBadge = (fase: FaseProyecto) => {
    const baseClasses = "px-2 py-1 text-caption font-mono font-bold uppercase tracking-widest border";
    switch (fase) {
      case "estudio":
        return <span className={cn(baseClasses, "bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--text-primary)]")}>Estudio</span>;
      case "ejecucion":
        return <span className={cn(baseClasses, "bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)]")}>Ejecución</span>;
      case "recepcion":
        return <span className={cn(baseClasses, "bg-[var(--bg-surface)] text-[var(--status-info)] border-[var(--status-info)]")}>Recepción</span>;
      case "pausado":
        return <span className={cn(baseClasses, "bg-[var(--bg-base)] text-[var(--text-muted)] border-[var(--border-default)]")}>Detenido</span>;
      default:
        return <span className={cn(baseClasses, "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--text-primary)]")}>{ETIQUETA_FASE[fase].toUpperCase()}</span>;
    }
  };

  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)] pb-32">
      <div className="max-w-7xl mx-auto pt-10 px-4 @xl:px-6 space-y-8">
        
        {/* HEADER */}
        <B2BHeader 
          title="Portafolio de obras" 
          subtitle="Monitor consolidado de rendimiento financiero y progreso operativo." 
        >
          <Link href="/dashboard/proyectos/nuevo">
            <B2BButton icon={Plus}>Crear proyecto</B2BButton>
          </Link>
        </B2BHeader>

        {/* KPIs SUPERIORES */}
        <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-3 gap-0 border-t border-l border-[var(--text-primary)] bg-[var(--bg-surface)]">
          {/* KPI 1 */}
          <div className="border-r border-b border-[var(--text-primary)] p-6 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <Building size={14} className="text-[var(--text-primary)]" />
              <p className="text-caption font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">Obras activas</p>
            </div>
            <p className="text-titulo font-mono font-black text-[var(--text-primary)] tracking-tight">{totalActivos}</p>
          </div>

          {/* KPI 2 */}
          <div className="border-r border-b border-[var(--text-primary)] p-6 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <BarChart size={14} className="text-[var(--text-primary)]" />
              <p className="text-caption font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">Cartera contratada</p>
            </div>
            <p className="text-titulo font-mono font-black text-[var(--text-primary)] tracking-tight break-words">{formatCLPCompacto(carteraContratada)}</p>
          </div>

          {/* KPI 3 */}
          <div className="border-r border-b border-[var(--text-primary)] p-6 min-w-0 @md:col-span-2 @4xl:col-span-1">
            <div className="flex items-center gap-2 mb-2">
              <Activity size={14} className="text-[var(--text-primary)]" />
              <p className="text-caption font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">Avance promedio</p>
            </div>
            <p className="text-titulo font-mono font-black text-[var(--text-primary)] tracking-tight">{avancePromedio === null ? "—" : formatPorcentaje(avancePromedio)}</p>
          </div>
        </div>

        {/* FILTROS Y BUSQUEDA */}
        <div className="flex flex-col @2xl:flex-row gap-4">
          <div className="w-full @2xl:w-[400px] min-w-0">
            <B2BInput aria-label="Buscar por nombre o cliente..." 
              icon={Search}
              type="text"
              placeholder="Buscar por nombre o cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-full @2xl:w-48">
            <B2BSelect
              aria-label="Filtrar por estado"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
            >
              <option value="todos">Todos los estados</option>
              <option value="ejecucion">En ejecución</option>
              <option value="estudio">En estudio</option>
              <option value="recepcion">En recepción</option>
              <option value="pausado">Detenidos</option>
              <option value="archivados">Archivados y terminados</option>
            </B2BSelect>
          </div>
        </div>

        {/* LISTADO DE PROYECTOS */}
        {filteredItems.length === 0 ? (
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-12 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 border border-[var(--text-primary)] bg-[var(--bg-elevated)] flex items-center justify-center mb-4">
              <FolderOpen size={20} className="text-[var(--text-primary)]" />
            </div>
            <h3 className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase tracking-widest mb-2">No se encontraron proyectos</h3>
            <p className="text-caption font-mono text-[var(--text-muted)] max-w-sm mb-6 uppercase">
              {errorCarga
                ? "NO SE PUDIERON CARGAR LOS PROYECTOS. RECARGA LA PÁGINA PARA REINTENTAR."
                : items.length === 0
                ? "AÚN NO TIENES PROYECTOS REGISTRADOS EN EL PORTAFOLIO. COMIENZA CREANDO TU PRIMERA OBRA."
                : "NO HAY RESULTADOS PARA TU BÚSQUEDA ACTUAL."}
            </p>
            {items.length === 0 && !errorCarga && (
              <Link href="/dashboard/proyectos/nuevo">
                <B2BButton>Crear proyecto</B2BButton>
              </Link>
            )}
          </div>
        ) : (
          <B2BTable>
            <B2BTableHeader className="@4xl:grid @4xl:grid-cols-12">
              <div className="col-span-3">Proyecto</div>
              <div className="col-span-3">Cliente</div>
              <div className="col-span-2">Presupuesto</div>
              <div className="col-span-2">Progreso</div>
              <div className="col-span-2 text-right">Estado</div>
            </B2BTableHeader>
            
            <B2BTableBody>
              {filteredItems.map((item) => (
                <Link
                  key={item.id}
                  href={`/dashboard/proyectos/${item.id}/resumen`}
                  className="block group"
                >
                  <B2BTableRow className="@4xl:grid @4xl:grid-cols-12 @4xl:gap-4 @4xl:px-6 @4xl:py-4 @4xl:items-center">
                    <div className="col-span-12 @4xl:col-span-3 min-w-0">
                      <p className="text-caption font-mono font-bold text-[var(--text-primary)] group-hover:underline uppercase tracking-wide truncate">
                        {item.nombre || "PROYECTO SIN NOMBRE"}
                      </p>
                      {item.esEjemplo && (
                        <p className="mt-2 text-caption font-mono font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                          Obra de ejemplo · no suma a los indicadores
                        </p>
                      )}
                      <p className="text-caption font-mono text-[var(--text-muted)] mt-2 truncate flex items-center gap-2 uppercase">
                        <MapPin size={12} className="text-[var(--text-primary)]" /> {[item.comuna, item.region].filter(Boolean).join(", ") || "UBICACIÓN NO DEFINIDA"}
                      </p>
                    </div>
                    
                    <div className="hidden @4xl:flex @4xl:col-span-3 min-w-0 items-center gap-2 text-caption font-mono text-[var(--text-primary)] uppercase">
                      <Briefcase size={14} className="text-[var(--text-muted)]" />
                      <span className="truncate">{item.cliente || "NO ESPECIFICADO"}</span>
                    </div>
                    
                    <div className="hidden @4xl:flex @4xl:col-span-2 min-w-0 items-center text-caption font-mono font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                      {formatMoneda(item.presupuesto, item.moneda)}
                    </div>

                    <div className="col-span-12 @4xl:col-span-2 flex items-center gap-4 min-w-0">
                      {item.avance === null ? (
                        <span className="text-caption font-mono text-[var(--text-muted)]" title="Sin partidas con avance cargado">—</span>
                      ) : (
                        <>
                          <span className="text-caption font-mono font-bold text-[var(--text-primary)] w-12 shrink-0 tabular-nums">{formatPorcentaje(item.avance, 0)}</span>
                          <div className="h-1.5 w-full max-w-[80px] bg-[var(--border-subtle)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--text-primary)]"
                              style={{ width: `${Math.min(100, Math.max(0, item.avance))}%` }}
                            />
                          </div>
                        </>
                      )}
                    </div>

                    <div className="col-span-12 @4xl:col-span-2 flex @4xl:justify-end mt-2 @4xl:mt-0">
                      {getStatusBadge(item.fase)}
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
