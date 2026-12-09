"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState, useEffect, useMemo } from "react";
import {
  Tractor,
  Wrench,
  Clock,
  Truck,
  MapPin,
  Package,
  TrendingUp,
  PieChart as PieChartIcon,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  ClipboardList,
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
import { useAuth } from "@/contexts/AuthContext";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { activosRepository } from "@/lib/repositories/ActivosRepository";
import {
  mantencionRepository,
  type Mantencion,
} from "@/lib/repositories/MantencionRepository";
import type { Maquinaria, Traslado } from "@/types/activos";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

// Paleta de colores para gráficos y estados
const COLOR_TIPO: Record<string, string> = {
  "Maquinaria Pesada": "var(--primary)",
  "Vehículo Liviano": "var(--status-info)",
  "Herramienta Mayor": "var(--status-warning)",
  Otros: "var(--accent)",
};

const COLOR_ESTADO: Record<string, string> = {
  Operativo: "var(--status-success)",
  "En Taller": "var(--status-warning)",
  "Dado de Baja": "var(--status-error)",
};

export default function ActivosHubPage() {
  const { user, sesion, loading: authLoading } = useAuth();
  const organizationId = sesion?.organizationId;

  const [maquinaria, setMaquinaria] = useState<Maquinaria[]>([]);
  const [traslados, setTraslados] = useState<Traslado[]>([]);
  const [mantenciones, setMantenciones] = useState<Mantencion[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isGuest = esSesionInvitada(user);
  const claveCarga = !authLoading && !isGuest && organizationId ? organizationId : null;
  const loading = authLoading || (claveCarga !== null && cargadoPara !== claveCarga);

  useEffect(() => {
    if (!claveCarga) return;

    let cancelado = false;

    async function cargarDatos() {
      try {
        const [maqDocs, trasDocs, mantDocs] = await Promise.all([
          activosRepository
            .listMaquinaria(claveCarga!)
            .catch((err: unknown) => {
              console.error("Error al cargar maquinaria:", err);
              return [] as Maquinaria[];
            }),
          activosRepository
            .listTraslados(claveCarga!)
            .catch((err: unknown) => {
              console.error("Error al cargar traslados:", err);
              return [] as Traslado[];
            }),
          mantencionRepository
            .listByOrganization(claveCarga!)
            .catch((err: unknown) => {
              console.error("Error al cargar mantenciones:", err);
              return [] as Mantencion[];
            }),
        ]);

        if (!cancelado) {
          setError(null);
          setMaquinaria(maqDocs);
          setTraslados(trasDocs);
          setMantenciones(mantDocs);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          const mensaje =
            mensajeErrorUsuario(err, "Error inesperado");
          setError(mensaje);
        }
      } finally {
        if (!cancelado) {
          setCargadoPara(claveCarga);
        }
      }
    }

    void cargarDatos();

    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  // Cálculos de métricas operativas
  const totalEquipos = maquinaria.length;
  const operativos = useMemo(
    () => maquinaria.filter((m) => m.estado === "Operativo").length,
    [maquinaria],
  );
  const enTaller = useMemo(
    () => maquinaria.filter((m) => m.estado === "En Taller").length,
    [maquinaria],
  );
  const dadosDeBaja = useMemo(
    () => maquinaria.filter((m) => m.estado === "Dado de Baja").length,
    [maquinaria],
  );

  const disponibilidadPct = useMemo(() => {
    if (totalEquipos === 0) return 100;
    return Math.round((operativos / totalEquipos) * 100);
  }, [totalEquipos, operativos]);

  const trasladosActivos = useMemo(
    () =>
      traslados.filter(
        (t) => t.estado === "En Faena" || t.estado === "En Tránsito",
      ).length,
    [traslados],
  );

  const mantencionesPendientes = useMemo(
    () =>
      mantenciones.filter(
        (m) => m.estado === "Programada" || m.estado === "En Curso",
      ).length,
    [mantenciones],
  );

  // Gráfico 1: Estado Operativo de la Maquinaria
  const flotaPorEstado = useMemo(() => {
    const conteo = {
      Operativo: operativos,
      "En Taller": enTaller,
      "Dado de Baja": dadosDeBaja,
    };

    return Object.entries(conteo)
      .map(([estado, cantidad]) => ({
        estado,
        label: estado,
        cantidad,
        color: COLOR_ESTADO[estado] || "var(--text-muted)",
      }))
      .filter((d) => d.cantidad > 0);
  }, [operativos, enTaller, dadosDeBaja]);

  // Gráfico 2: Composición por Tipo de Maquinaria
  const flotaPorTipo = useMemo(() => {
    const conteo = new Map<string, number>();
    for (const m of maquinaria) {
      const tipo = m.tipo || "Otros";
      conteo.set(tipo, (conteo.get(tipo) ?? 0) + 1);
    }

    return Array.from(conteo.entries())
      .map(([tipo, value]) => ({
        name: tipo,
        value,
        color: COLOR_TIPO[tipo] || "var(--primary)",
      }))
      .sort((a, b) => b.value - a.value);
  }, [maquinaria]);

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        <EncabezadoPagina
          seccion="Centro de operaciones"
          icono={Tractor}
          titulo="Activos y Maquinaria"
          descripcion="Control centralizado de flota, herramientas pesadas y equipos: disponibilidad operativa, mantenciones preventivas y traslados en faena en tiempo real."
        />

        {error && (
          <div className="border border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] p-3 text-sm">
            No se pudieron cargar los datos de la flota. {error} Los
            indicadores de esta página pueden estar incompletos.
          </div>
        )}

        {/* ── ROW 2: Métricas (KPIs Brutalistas de Alta Gama) ── */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-4">
          {/* Equipos Operativos + Escudo de Disponibilidad */}
          <B2BPanel relleno="amplio" className="border-[var(--text-primary)] flex flex-wrap items-center justify-between gap-4 group hover:bg-[var(--text-primary)] transition-colors duration-300">
            <div className="flex flex-col gap-2 min-w-0">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2 group-hover:text-[var(--text-muted)]">
                <Tractor size={14} aria-hidden /> Flota de Maquinaria
              </span>
              <div className="text-4xl font-mono font-black text-[var(--text-primary)] group-hover:text-[var(--bg-surface)]">
                {loading ? "…" : operativos}
                <span className="text-lg text-[var(--text-muted)]">
                  /{loading ? "…" : totalEquipos}
                </span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 text-right">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--text-muted)]">
                Disponibilidad
              </span>
              {loading ? (
                <div className="text-xs font-mono font-bold text-[var(--text-muted)]">
                  Cargando…
                </div>
              ) : enTaller > 0 ? (
                <div className="inline-flex items-center gap-2 px-2 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] text-[10px] font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--status-warning)] group-hover:border-[var(--status-warning)] group-hover:text-[var(--bg-surface)] transition-colors">
                  <AlertTriangle size={14} aria-hidden /> {enTaller} en taller (
                  {disponibilidadPct}%)
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-2 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] text-[10px] font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--status-success)] group-hover:border-[var(--status-success)] group-hover:text-[var(--bg-surface)] transition-colors">
                  <CheckCircle2 size={14} aria-hidden /> 100% Operativo
                </div>
              )}
            </div>
          </B2BPanel>

          {/* Mantenimientos Pendientes */}
          <B2BPanel relleno="amplio" className="border-[var(--text-primary)] flex flex-col justify-center gap-2 group hover:bg-[var(--text-primary)] transition-colors duration-300">
            <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--text-muted)]">
              Mantenimiento
            </span>
            <div className="inline-flex items-center gap-2 px-3 py-2 bg-[var(--bg-base)] border border-[var(--text-primary)] text-xs font-mono font-bold text-[var(--text-primary)] group-hover:bg-[var(--bg-elevated)] group-hover:text-[var(--text-primary)] transition-colors w-fit">
              <Wrench size={14} aria-hidden />{" "}
              {loading ? "…" : mantencionesPendientes} Servicios Programados
            </div>
          </B2BPanel>

          {/* Equipos en Faena / Despliegue */}
          <div className="bg-[var(--text-primary)] border border-[var(--text-primary)] p-6 flex items-center gap-6 @xl:col-span-2 @4xl:col-span-1">
            <div className="text-5xl font-mono font-black text-[var(--bg-surface)] tabular-nums">
              {loading ? "…" : trasladosActivos}
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-wider">
                Equipos en
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
                Faena / Traslado
              </span>
            </div>
          </div>
        </div>

        {/* ── ROW 3: Módulos del Sistema (PremiumModuleCard) ── */}
        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-6 items-start">
          {/* Gestión de Flota (Naranja/Ámbar) */}
          <PremiumModuleCard
            title="Gestión de Flota"
            icon={<Tractor size={22} />}
            themeColor="orange"
            links={[
              {
                label: "Flota de Maquinaria",
                href: "/dashboard/activos/maquinaria",
                icon: <Tractor size={18} />,
                badge: "Registro",
              },
              {
                label: "Fichas Técnicas y Patentes",
                href: "/dashboard/activos/maquinaria",
                icon: <ClipboardList size={18} />,
              },
              {
                label: "Control de Horómetros y Costos",
                href: "/dashboard/activos/maquinaria",
                icon: <TrendingUp size={18} />,
                badge: "Tarifas/Hora",
              },
              {
                label: "Reporte de Disponibilidad",
                href: "/dashboard/activos/maquinaria",
                icon: <BarChart3 size={18} />,
                badge: "Indicadores",
              },
            ]}
          />

          {/* Mantenimiento y Taller (Azul) */}
          <PremiumModuleCard
            title="Mantenimiento y Taller"
            icon={<Wrench size={22} />}
            themeColor="blue"
            links={[
              {
                label: "Plan de Mantención Preventiva",
                href: "/dashboard/activos/mantenciones",
                icon: <Clock size={18} />,
                badge: "Calendario",
              },
              {
                label: "Órdenes de Trabajo y Servicios",
                href: "/dashboard/activos/mantenciones",
                icon: <Wrench size={18} />,
                badge: "Taller",
              },
              {
                label: "Historial de Reparaciones",
                href: "/dashboard/activos/mantenciones",
                icon: <CheckCircle2 size={18} />,
              },
            ]}
          />

          {/* Trazabilidad y Faenas (Verde) */}
          <PremiumModuleCard
            title="Trazabilidad y Faenas"
            icon={<Truck size={22} />}
            themeColor="green"
            links={[
              {
                label: "Traslados entre Obras",
                href: "/dashboard/activos/traslados",
                icon: <Truck size={18} />,
                badge: "Guías",
              },
              {
                label: "Equipos Asignados en Faena",
                href: "/dashboard/activos/traslados",
                icon: <MapPin size={18} />,
                badge: "Ubicación",
              },
              {
                label: "Inventario de Bodega y Pañol",
                href: "/dashboard/activos/inventario",
                icon: <Package size={18} />,
                badge: "Stock",
              },
            ]}
          />
        </div>

        {/* ── ROW 4: Gráficos (Brutalist Executive Style) ── */}
        <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-6">
          {/* Gráfico 1: Estado Operativo de la Flota */}
          <B2BPanel relleno="amplio" className="border-[var(--text-primary)] flex flex-col min-h-[350px] min-w-0">
            <div className="flex items-center gap-3 mb-8 border-b border-[var(--text-primary)] pb-4">
              <div className="w-10 h-10 shrink-0 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)]">
                <TrendingUp size={20} aria-hidden />
              </div>
              <h3 className="text-lg font-mono font-black text-[var(--text-primary)] tracking-tight uppercase min-w-0 break-words">
                Estado Operativo de la Flota
              </h3>
            </div>
            <div className="h-64 w-full flex-1">
              {loading ? (
                <div className="h-full flex items-center justify-center text-sm font-mono text-[var(--text-muted)]">
                  Cargando…
                </div>
              ) : flotaPorEstado.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm font-mono text-[var(--text-muted)]">
                  Aún no hay equipos registrados.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={flotaPorEstado}
                    margin={{ top: 5, right: 0, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border-subtle)"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fontSize: 10,
                        fill: "var(--text-muted)",
                        fontFamily: "monospace",
                      }}
                      dy={10}
                      interval={0}
                      height={40}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fontSize: 10,
                        fill: "var(--text-muted)",
                        fontFamily: "monospace",
                      }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "0px",
                        border: "1px solid var(--ink)",
                        boxShadow: "var(--shadow-modal)",
                        background: "var(--bg-surface)",
                        color: "var(--text-primary)",
                        fontFamily: "monospace",
                      }}
                    />
                    <Bar dataKey="cantidad" radius={[0, 0, 0, 0]}>
                      {flotaPorEstado.map((d) => (
                        <Cell key={d.estado} fill={d.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </B2BPanel>

          {/* Gráfico 2: Composición por Tipo de Maquinaria */}
          <B2BPanel relleno="amplio" className="border-[var(--text-primary)] flex flex-col @6xl:flex-row items-center gap-8 min-h-[350px] min-w-0">
            <div className="w-full @6xl:w-1/3 flex flex-col gap-6 min-w-0">
              <div className="flex items-center gap-3 border-b border-[var(--text-primary)] pb-4">
                <div className="w-10 h-10 shrink-0 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)]">
                  <PieChartIcon size={20} aria-hidden />
                </div>
                <h3 className="text-lg font-mono font-black text-[var(--text-primary)] tracking-tight uppercase min-w-0 break-words">
                  Composición por Categoría
                </h3>
              </div>
              <div className="flex flex-col gap-3 pl-2 max-h-40 overflow-y-auto">
                {flotaPorTipo.length === 0 ? (
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    Sin datos registrados.
                  </div>
                ) : (
                  flotaPorTipo.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center gap-3 text-xs font-mono font-bold text-[var(--text-primary)]"
                    >
                      <div
                        className="w-2.5 h-2.5 border border-[var(--text-primary)] shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.name}</span>
                      <span className="ml-auto font-mono text-[var(--text-muted)]">
                        ({item.value})
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="h-64 w-full @6xl:w-2/3 min-w-0">
              {loading ? (
                <div className="h-full flex items-center justify-center text-sm font-mono text-[var(--text-muted)]">
                  Cargando…
                </div>
              ) : flotaPorTipo.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm font-mono text-[var(--text-muted)]">
                  Sin datos.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={flotaPorTipo}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      stroke="var(--ink)"
                      strokeWidth={1}
                    >
                      {flotaPorTipo.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: "0px",
                        border: "1px solid var(--ink)",
                        boxShadow: "var(--shadow-modal)",
                        background: "var(--bg-surface)",
                        color: "var(--text-primary)",
                        fontFamily: "monospace",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </B2BPanel>
        </div>
      </div>
    </div>
  );
}
