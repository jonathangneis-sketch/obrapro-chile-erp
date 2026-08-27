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
  BORRADOR: "#a1a1aa",
  PENDIENTE_APROBACION: "#d97706",
  APROBADA: "#3b82f6",
  ENVIADA: "#0891b2",
  RECEPCIONADA_PARCIAL: "#0d9488",
  RECEPCIONADA: "#16a34a",
  ANULADA: "#dc2626",
};

const COLOR_ESPECIALIDAD = [
  "#F59E0B", "#3B82F6", "#10B981", "#8B5CF6", "#EC4899",
  "#06B6D4", "#F97316", "#84CC16", "#6366F1", "#71717A",
];

// Las 8 tarjetas de este hub apuntaban a 5 rutas que no existían (404 real al
// hacer clic). Se detectó en la auditoría del 19-ago-2026 y se cerró
// construyendo los módulos faltantes: Solicitudes de Materiales, Cotizaciones,
// Guías de Despacho e Inventario Valorizado. "Evaluación y Cuentas" se
// redirigió a Proveedores, donde la evaluación ya vivía de verdad.

export default function AbastecimientoHubPage() {
  const { ordenes, loading: loadingOC } = useOrdenesCompra();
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
  const ocConDesviacion = useMemo(
    () => ordenes.filter((o) => o.tieneDesviacion).length,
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
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505]">

      {/* Ethereal Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1000px] h-[500px] opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-orange-500/20 via-transparent to-transparent blur-3xl rounded-full" />
      </div>

      <div className="max-w-[1400px] mx-auto w-full relative z-10 space-y-12">
        {/* Header */}
        <div className="flex flex-col gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Centro de Operaciones
              </p>
            </div>

            <h1 className="text-5xl md:text-6xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter">
              Abastecimiento <span className="text-orange-500 font-serif italic font-normal">y OC</span>
            </h1>
            <p className="text-base text-zinc-500 dark:text-zinc-400 mt-4 max-w-2xl leading-relaxed font-medium">
              Gestión centralizada de compras para obras, Órdenes de compra, control de proveedores y administración de inventario en tiempo real.
            </p>
          </div>

          {/* Top KPI Cards row - datos reales de Firestore (antes hardcodeados) */}
          <div className="flex flex-wrap gap-4 items-stretch mt-4">

            {/* Proveedores activos + desviaciones financieras */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex gap-8 items-center h-full">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Users size={12} /> Proveedores Activos
                  </span>
                  <div className="text-2xl font-black text-zinc-800 dark:text-zinc-100">
                    {cargando ? "…" : proveedoresActivos}
                    <span className="text-sm font-bold text-zinc-400">/{cargando ? "…" : proveedores.length}</span>
                  </div>
                </div>
                <div className="w-[1px] h-12 bg-black/[0.05] dark:bg-white/[0.05]" />
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">
                    Escudo Financiero
                  </span>
                  {cargando ? (
                    <div className="text-xs font-bold text-zinc-400">Cargando…</div>
                  ) : ocConDesviacion > 0 ? (
                    <div className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400 bg-red-500/10 px-2.5 py-1 rounded-md border border-red-500/20">
                      <AlertTriangle size={14} /> {ocConDesviacion} OC con desviación
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20">
                      <CheckCircle2 size={14} /> Sin desviaciones
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* OC Pendientes de aprobación */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex flex-col justify-center gap-1.5 h-full">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Aprobaciones</span>
                <div className="flex items-center gap-2 text-xs font-bold text-orange-600 dark:text-orange-400 bg-orange-500/10 px-2.5 py-1 rounded-md border border-orange-500/20">
                  <ShoppingCart size={14} /> {cargando ? "…" : ocPendientes} OC Pendientes
                </div>
              </div>
            </div>

            {/* OC en tránsito (enviadas o recepcionadas parcialmente) */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[1.5rem]">
              <div className="bg-white dark:bg-zinc-900/50 rounded-[calc(1.5rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-5 flex items-center gap-4 h-full">
                <div className="text-3xl font-black text-blue-500">{cargando ? "…" : ocEnTransito}</div>
                <div className="flex flex-col text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  <span>OC en</span>
                  <span>Tránsito</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bento Grid */}
        <BentoGrid className="max-w-none items-start">
          <BentoGridItem colSpan={4} className="grid grid-cols-1 md:grid-cols-3 gap-6">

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
                // Antes apuntaba a /cuentas (404: no existe ni la página ni el
                // dominio de "cuenta corriente por proveedor"). La evaluación
                // por rating sí es real y vive dentro del directorio.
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
                // Ambas dejan de ser "Pronto": las pantallas existen y leen la
                // bodega real del proyecto activo (recepciones y valorización).
                { label: "Guías de Despacho", href: "/dashboard/abastecimiento/guias", icon: <Truck size={18} />, badge: "Recepciones" },
                { label: "Inventario Valorizado", href: "/dashboard/abastecimiento/valorizado", icon: <FileCheck size={18} />, badge: "PPM" },
              ]}
            />

          </BentoGridItem>

          {/* Gráficos en Segunda Fila — datos reales de Firestore */}
          <BentoGridItem colSpan={4} className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">

            {/* Gráfico 1: Backlog de OC por estado */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem]">
              <div className="bg-white dark:bg-zinc-900/80 rounded-[calc(2rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-6 h-full flex flex-col">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500">
                      <TrendingUp size={20} />
                    </div>
                    <h3 className="text-lg font-black text-zinc-900 dark:text-white tracking-tight">
                      Órdenes de Compra por Estado
                    </h3>
                  </div>
                </div>
                <div className="h-64 w-full">
                  {cargando ? (
                    <div className="h-full flex items-center justify-center text-sm text-zinc-400">Cargando…</div>
                  ) : ocPorEstado.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-sm text-zinc-400">Aún no hay Órdenes de Compra.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={ocPorEstado} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#71717a' }} dy={10} interval={0} angle={-20} textAnchor="end" height={50} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#71717a' }} allowDecimals={false} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid rgba(0,0,0,0.05)', boxShadow: '0 8px 30px rgba(0,0,0,0.08)' }} />
                        <Bar dataKey="cantidad" radius={[6, 6, 0, 0]}>
                          {ocPorEstado.map((d) => (
                            <Cell key={d.estado} fill={d.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Gráfico 2: Proveedores por especialidad */}
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem]">
              <div className="bg-white dark:bg-zinc-900/80 rounded-[calc(2rem-0.375rem)] shadow-sm border border-black/[0.03] dark:border-white/[0.02] p-6 h-full flex flex-col md:flex-row items-center gap-8">
                <div className="w-full md:w-1/3 flex flex-col gap-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                      <PieChartIcon size={20} />
                    </div>
                    <h3 className="text-lg font-black text-zinc-900 dark:text-white tracking-tight">
                      Proveedores por Especialidad
                    </h3>
                  </div>
                  <div className="flex flex-col gap-3 pl-2 max-h-40 overflow-y-auto">
                    {proveedoresPorEspecialidad.map((item) => (
                      <div key={item.name} className="flex items-center gap-3 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        {item.name}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="h-64 w-full md:w-2/3">
                  {cargando ? (
                    <div className="h-full flex items-center justify-center text-sm text-zinc-400">Cargando…</div>
                  ) : proveedoresPorEspecialidad.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-sm text-zinc-400">Aún no hay proveedores con especialidad registrada.</div>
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
                        >
                          {proveedoresPorEspecialidad.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid rgba(0,0,0,0.05)', boxShadow: '0 8px 30px rgba(0,0,0,0.08)' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

          </BentoGridItem>
        </BentoGrid>
      </div>
    </div>
  );
}
