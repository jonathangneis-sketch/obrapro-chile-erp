"use client";

import React, { useMemo } from "react";
import {
  ShoppingCart,
  Users,
  Package,
  ClipboardList,
  UserPlus,
  Truck,
  FileCheck,
  TrendingUp,
  PieChart as PieChartIcon,
  HardHat,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
import { useOrdenesCompra } from "@/hooks/useOrdenesCompra";
import { useProveedores } from "@/hooks/useProveedores";
import { ESTADO_OC_LABELS, ESPECIALIDAD_LABELS, type EstadoOC, type EspecialidadProveedor } from "@/types/abastecimiento";

// Paleta fija por estado de OC — coherente con ESTADO_OC_COLOR pero segura
// para usar como `fill` de recharts (no necesita ser clase Tailwind).
const COLOR_ESTADO: Record<EstadoOC, string> = {
  BORRADOR: "var(--text-muted)",
  PENDIENTE_APROBACION: "var(--status-warning)",
  APROBADA: "var(--status-info)",
  ENVIADA: "var(--status-info)",
  RECEPCIONADA_PARCIAL: "var(--accent)",
  RECEPCIONADA: "var(--status-success)",
  ANULADA: "var(--status-error)",
};

const COLOR_ESPECIALIDAD = [
  "var(--status-warning)", "var(--status-info)", "var(--status-success)", "var(--accent)", "var(--status-error)",
  "var(--status-info)", "var(--primary)", "var(--status-success)", "var(--accent)", "var(--text-muted)",
];

// Las 8 tarjetas de este hub apuntaban a 5 rutas que no existían (404 real al
// hacer clic). Se detectó en la auditoría del 19-ago-2026 y se cerró
// construyendo los módulos faltantes: Solicitudes de Materiales, Cotizaciones,
// Guías de Despacho e Inventario Valorizado. "Evaluación y Cuentas" se
// redirigió a Proveedores, donde la evaluación ya vivía de verdad.

export default function AbastecimientoHubPage() {
  const { ordenes, loading: loadingOC, error: errorOC } = useOrdenesCompra();
  const { proveedores, loading: loadingProv } = useProveedores();

  const proveedoresActivos = useMemo(
    () => proveedores.filter((p) => p.estado === "activo").length,
    [proveedores],
  );
  const ocPendientes = useMemo(
    () => ordenes.filter((o) => o.estado === "PENDIENTE_APROBACION").length,
    [ordenes],
  );
  const ocEnTransito = useMemo(
    () => ordenes.filter((o) => o.estado === "ENVIADA" || o.estado === "RECEPCIONADA_PARCIAL").length,
    [ordenes],
  );
  // Solo cuentan las OC aún vivas: una OC anulada o ya recepcionada con
  // sobrecosto ya no es una alerta accionable.
  const ocConDesviacion = useMemo(
    () =>
      ordenes.filter(
        (o) =>
          o.tieneDesviacion &&
          o.estado !== "ANULADA" &&
          o.estado !== "RECEPCIONADA",
      ).length,
    [ordenes],
  );

  // Backlog real de OC por estado — reemplaza el gráfico de línea con datos
  // inventados ("esteMes"/"mesPasado") por algo que sí se puede calcular hoy:
  // dónde está atascada la cola de compras.
  const ocPorEstado = useMemo(() => {
    const conteo = new Map<EstadoOC, number>();
    for (const oc of ordenes) conteo.set(oc.estado, (conteo.get(oc.estado) ?? 0) + 1);
    return (Object.keys(ESTADO_OC_LABELS) as EstadoOC[])
      .map((estado) => ({ estado, label: ESTADO_OC_LABELS[estado], cantidad: conteo.get(estado) ?? 0, color: COLOR_ESTADO[estado] }))
      .filter((d) => d.cantidad > 0);
  }, [ordenes]);

  // Proveedores por especialidad — un proveedor puede aportar a más de una
  // rebanada porque `especialidades` es un arreglo; es el dato real
  // disponible hoy (reemplaza el pie de "Stock en Bodega", que exigiría
  // agregar bodega entre proyectos y no existe como hook hoy).
  const proveedoresPorEspecialidad = useMemo(() => {
    const conteo = new Map<EspecialidadProveedor, number>();
    for (const p of proveedores) {
      for (const esp of p.especialidades ?? []) {
        conteo.set(esp, (conteo.get(esp) ?? 0) + 1);
      }
    }
    return Array.from(conteo.entries())
      .map(([esp, value], i) => ({ name: ESPECIALIDAD_LABELS[esp], value, color: COLOR_ESPECIALIDAD[i % COLOR_ESPECIALIDAD.length] }))
      .sort((a, b) => b.value - a.value);
  }, [proveedores]);

  const cargando = loadingOC || loadingProv;

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-[var(--status-warning)]" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Centro de Operaciones
              </p>
            </div>
            
            <h1 className="text-3xl @md:text-4xl @3xl:text-5xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight break-words">
              Abastecimiento <span className="text-[var(--status-warning)]">y OC</span>
            </h1>
            <p className="text-sm font-mono text-[var(--text-primary)] mt-4 max-w-2xl leading-relaxed">
              Gestión centralizada de compras para obras, Órdenes de compra, control de proveedores y administración de inventario en tiempo real.
            </p>
          </div>
        </div>

        {errorOC && (
          <div className="border border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] p-3 text-sm font-mono">
            No se pudieron cargar las órdenes de compra: {errorOC}. Los indicadores de esta página pueden estar incompletos.
          </div>
        )}

        {/* ── ROW 2: Métricas (KPIs) ── */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-4">
          
          {/* Proveedores Activos + Escudo */}
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-wrap items-center justify-between gap-4 group hover:bg-[var(--text-primary)] transition-colors duration-300">
            <div className="flex flex-col gap-2 min-w-0">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2 group-hover:text-[var(--text-muted)]">
                <Users size={14} /> Proveedores
              </span>
              <div className="text-4xl font-mono font-black text-[var(--text-primary)] group-hover:text-[var(--bg-surface)]">
                {cargando ? "…" : proveedoresActivos}
                <span className="text-lg text-[var(--text-muted)]">/{cargando ? "…" : proveedores.length}</span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 text-right">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--text-muted)]">
                Escudo Financiero
              </span>
              {cargando ? (
                <div className="text-xs font-mono font-bold text-[var(--text-muted)]">Cargando…</div>
              ) : ocConDesviacion > 0 ? (
                <div className="inline-flex items-center gap-2 px-2 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] text-[10px] font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--status-error)] group-hover:border-[var(--status-error)] group-hover:text-[var(--bg-surface)] transition-colors">
                  <AlertTriangle size={14} /> {ocConDesviacion} Desviaciones
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-2 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] text-[10px] font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--status-success)] group-hover:border-[var(--status-success)] group-hover:text-[var(--bg-surface)] transition-colors">
                  <CheckCircle2 size={14} /> Sin desviaciones
                </div>
              )}
            </div>
          </div>

          {/* Aprobaciones Pendientes */}
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-col justify-center gap-2 group hover:bg-[var(--text-primary)] transition-colors duration-300">
            <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--text-muted)]">Aprobaciones</span>
            <div className="inline-flex items-center gap-2 px-3 py-2 bg-[var(--bg-base)] border border-[var(--text-primary)] text-xs font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--bg-surface)] group-hover:text-[var(--text-primary)] transition-colors w-fit">
              <ShoppingCart size={14} /> {cargando ? "…" : ocPendientes} OC Pendientes
            </div>
          </div>
          
          {/* OC en tránsito */}
          <div className="bg-[var(--text-primary)] border border-[var(--text-primary)] p-6 flex items-center gap-6 @xl:col-span-2 @4xl:col-span-1">
            <div className="text-5xl font-mono font-black text-[var(--bg-surface)] tabular-nums">{cargando ? "…" : ocEnTransito}</div>
            <div className="flex flex-col">
              <span className="text-[11px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-wider">
                OC en
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
                Tránsito
              </span>
            </div>
          </div>
        </div>

        {/* ── ROW 3: Módulos del Sistema ── */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-6 items-start">
          {/* Gestión de Compras (Naranja) */}
          <PremiumModuleCard
            title="Gestión de Compras"
            icon={<ShoppingCart size={22} />}
            themeColor="orange"
            links={[
              { label: "Órdenes de Compra", href: "/dashboard/abastecimiento/ordenes-compra", icon: <ShoppingCart size={18} />, badge: "Aprobaciones" },
              { label: "Solicitudes de Materiales", href: "/dashboard/abastecimiento/solicitudes", icon: <ClipboardList size={18} />, badge: "Requisición" },
              { label: "Cotizaciones", href: "/dashboard/abastecimiento/cotizaciones", icon: <TrendingUp size={18} />, badge: "Comparador" },
              { label: "Reportes de Gasto", href: "/dashboard/abastecimiento/reportes", icon: <BarChart3 size={18} />, badge: "Por categoría/proveedor" },
            ]}
          />

          {/* Red de Proveedores (Azul) */}
          <PremiumModuleCard
            title="Red de Proveedores"
            icon={<Users size={22} />}
            themeColor="blue"
            links={[
              { label: "Directorio de Proveedores", href: "/dashboard/abastecimiento/proveedores", icon: <Users size={18} /> },
              { label: "Evaluación de Proveedores", href: "/dashboard/abastecimiento/proveedores", icon: <UserPlus size={18} /> },
              { label: "Subcontratos", href: "/dashboard/abastecimiento/subcontratos", icon: <HardHat size={18} />, badge: "Ley 20.123" },
            ]}
          />

          {/* Control de Inventario (Verde) */}
          <PremiumModuleCard
            title="Control de Inventario"
            icon={<Package size={22} />}
            themeColor="green"
            links={[
              { label: "Bodega Central", href: "/dashboard/abastecimiento/bodega-central", icon: <Package size={18} />, badge: "Stock" },
              { label: "Guías de Despacho", href: "/dashboard/abastecimiento/guias", icon: <Truck size={18} />, badge: "Recepciones" },
              { label: "Inventario Valorizado", href: "/dashboard/abastecimiento/valorizado", icon: <FileCheck size={18} />, badge: "PPM" },
            ]}
          />
        </div>

        {/* ── ROW 4: Gráficos (Brutalist Style) ── */}
        <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-6">

          {/* Gráfico 1: Backlog de OC por estado */}
          <div className="border border-[var(--text-primary)] bg-[var(--bg-surface)] p-4 @xl:p-6 flex flex-col min-h-[350px] min-w-0">
            <div className="flex items-center gap-3 mb-8 border-b border-[var(--text-primary)] pb-4">
              <div className="w-10 h-10 shrink-0 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)]">
                <TrendingUp size={20} />
              </div>
              <h3 className="text-lg font-mono font-black text-[var(--text-primary)] tracking-tight uppercase min-w-0 break-words">
                Órdenes de Compra por Estado
              </h3>
            </div>
            <div className="h-64 w-full flex-1">
              {cargando ? (
                <div className="h-full flex items-center justify-center text-sm font-mono text-[var(--text-muted)]">Cargando…</div>
              ) : ocPorEstado.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm font-mono text-[var(--text-muted)]">Aún no hay Órdenes de Compra.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ocPorEstado} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'monospace' }} dy={10} interval={0} angle={-20} textAnchor="end" height={50} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'monospace' }} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: '0px', border: '1px solid var(--ink)', boxShadow: 'var(--shadow-modal)', background: 'var(--bg-surface)', color: 'var(--text-primary)', fontFamily: 'monospace' }} />
                    <Bar dataKey="cantidad" radius={[0, 0, 0, 0]}>
                      {ocPorEstado.map((d) => (
                        <Cell key={d.estado} fill={d.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Gráfico 2: Proveedores por especialidad */}
          <div className="border border-[var(--text-primary)] bg-[var(--bg-surface)] p-4 @xl:p-6 flex flex-col @6xl:flex-row items-center gap-8 min-h-[350px] min-w-0">
            <div className="w-full @6xl:w-1/3 flex flex-col gap-6 min-w-0">
              <div className="flex items-center gap-3 border-b border-[var(--text-primary)] pb-4">
                <div className="w-10 h-10 shrink-0 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)]">
                  <PieChartIcon size={20} />
                </div>
                <h3 className="text-lg font-mono font-black text-[var(--text-primary)] tracking-tight uppercase min-w-0 break-words">
                  Proveedores por Especialidad
                </h3>
              </div>
              <div className="flex flex-col gap-3 pl-2 max-h-40 overflow-y-auto">
                {proveedoresPorEspecialidad.map((item) => (
                  <div key={item.name} className="flex items-center gap-3 text-xs font-mono font-bold text-[var(--text-primary)]">
                    <div className="w-2.5 h-2.5 border border-[var(--text-primary)] shrink-0" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </div>
                ))}
              </div>
            </div>
            <div className="h-64 w-full @6xl:w-2/3 min-w-0">
              {cargando ? (
                <div className="h-full flex items-center justify-center text-sm font-mono text-[var(--text-muted)]">Cargando…</div>
              ) : proveedoresPorEspecialidad.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm font-mono text-[var(--text-muted)]">Sin datos.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={proveedoresPorEspecialidad}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      stroke="var(--ink)"
                      strokeWidth={1}
                    >
                      {proveedoresPorEspecialidad.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '0px', border: '1px solid var(--ink)', boxShadow: 'var(--shadow-modal)', background: 'var(--bg-surface)', color: 'var(--text-primary)', fontFamily: 'monospace' }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
