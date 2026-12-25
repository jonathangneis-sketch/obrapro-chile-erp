"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  Box,
  CheckCircle,
  Clock,
  AlertTriangle,
  Plus,
  ClipboardList,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { obtenerCubicacionesProyecto } from "@/lib/repositories/cubicacionRepo";
import { TotalCubicacion } from "@/lib/engines/cubicacionEngine";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { getSolicitudes } from "@/lib/repositories/solicitudesRepository";
import type { OrdenCompra, SolicitudMaterial } from "@/types/abastecimiento";
import { B2BPanel } from "@/components/b2b/B2BPanel";

interface Contadores {
  solicitudesPendientes: number;
  ocEnAprobacion: number;
  ocEmitidas: number;
  ocPorRecibir: number;
  ocRecepcionadas: number;
}

function contar(ocs: OrdenCompra[], sols: SolicitudMaterial[]): Contadores {
  return {
    solicitudesPendientes: sols.filter((s) => s.estado === "PENDIENTE_APROBACION").length,
    ocEnAprobacion: ocs.filter((o) => o.estado === "PENDIENTE_APROBACION").length,
    ocEmitidas: ocs.filter((o) => o.estado === "APROBADA" || o.estado === "ENVIADA").length,
    ocPorRecibir: ocs.filter((o) => o.estado === "RECEPCIONADA_PARCIAL").length,
    ocRecepcionadas: ocs.filter((o) => o.estado === "RECEPCIONADA").length,
  };
}

export default function PanelAbastecimientoProyecto({ proyectoId }: { proyectoId: string }) {
  const { sesion } = useAuth();
  const { puedeIrA } = usePermissions();
  const orgId = sesion?.organizationId ?? "";

  const [cubicacion, setCubicacion] = useState<TotalCubicacion | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorCub, setErrorCub] = useState<string | null>(null);

  const [contadores, setContadores] = useState<Contadores | null>(null);
  const [errorCompras, setErrorCompras] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    async function loadData() {
      setIsLoading(true);
      setErrorCub(null);
      try {
        const cubList = await obtenerCubicacionesProyecto(proyectoId);
        if (!cancelado && cubList && cubList.length > 0) {
          // Asumimos que cubList[0] es la cubicación oficial aprobada como línea base
          setCubicacion(cubList[0] as TotalCubicacion);
        }
      } catch (err) {
        console.error("Error al cargar la cubicación para abastecimiento:", err);
        if (!cancelado) setErrorCub("No se pudo cargar la línea base de cubicación.");
      } finally {
        if (!cancelado) setIsLoading(false);
      }
    }
    loadData();
    return () => {
      cancelado = true;
    };
  }, [proyectoId]);

  // Estado real de las compras del proyecto (antes eran tres "0" fijos).
  useEffect(() => {
    if (!orgId) return;
    let cancelado = false;
    Promise.all([
      getOrdenesCompra(orgId, { proyectoId }),
      getSolicitudes(orgId, { proyectoId }),
    ])
      .then(([ocs, sols]) => {
        if (!cancelado) {
          setErrorCompras(null);
          setContadores(contar(ocs, sols));
        }
      })
      .catch((e) => {
        console.error("Error al cargar el estado de compras:", e);
        if (!cancelado) setErrorCompras("No se pudo cargar el estado de las compras.");
      });
    return () => {
      cancelado = true;
    };
  }, [orgId, proyectoId]);

  const filas: { icono: React.ReactNode; label: string; valor: number | undefined; href?: string }[] = [
    {
      icono: <ClipboardList className="text-[var(--status-warning)]" size={16} />,
      label: "Solicitudes por aprobar",
      valor: contadores?.solicitudesPendientes,
      href: "/dashboard/abastecimiento/solicitudes",
    },
    {
      icono: <Clock className="text-[var(--status-warning)]" size={16} />,
      label: "OC en aprobación",
      valor: contadores?.ocEnAprobacion,
      href: `/dashboard/proyectos/${proyectoId}/abastecimiento/aprobaciones`,
    },
    {
      icono: <ShoppingCart className="text-[var(--status-info)]" size={16} />,
      label: "OC emitidas (por recibir)",
      valor: contadores?.ocEmitidas,
      href: "/dashboard/abastecimiento/ordenes-compra?tab=porrecibir",
    },
    {
      icono: <Box className="text-[var(--status-info)]" size={16} />,
      label: "Recepciones parciales",
      valor: contadores?.ocPorRecibir,
      href: "/dashboard/abastecimiento/ordenes-compra?tab=porrecibir",
    },
    {
      icono: <CheckCircle className="text-[var(--status-success)]" size={16} />,
      label: "OC recepcionadas",
      valor: contadores?.ocRecepcionadas,
      href: "/dashboard/abastecimiento/ordenes-compra?tab=recibidas",
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      <EncabezadoPagina
        icono={ShoppingCart}
        seccion="Obra"
        titulo="Abastecimiento de obra"
        descripcion="Compras del proyecto contrastadas con los requerimientos de la línea base cubicada."
        acciones={
          puedeIrA("/dashboard/abastecimiento/solicitudes") ? (
          <Link
            href="/dashboard/abastecimiento/solicitudes"
            className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-opacity hover:opacity-90"
          >
            <Plus size={14} aria-hidden /> Nueva solicitud de compra
          </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 @4xl:grid-cols-3 gap-6">
        {/* LÍNEA BASE (CUBICACIÓN) */}
        <div className="@4xl:col-span-2 space-y-4 min-w-0">
          {cubicacion && cubicacion.insumosTotales.length > 0 && (
            <div className="flex items-center gap-2 p-4 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)] text-[var(--status-info)]">
              <CheckCircle size={18} />
              <span className="text-sm font-medium">
                Línea base cargada desde el motor de Cubicaciones.
              </span>
            </div>
          )}

          <B2BPanel className="overflow-hidden">
            <div className="p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
              <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider flex items-center gap-2">
                <Box size={16} className="text-[var(--text-muted)]" />
                Requerimientos cubicados (BOM)
              </h3>
            </div>

            <div className="p-0">
              {isLoading ? (
                <div className="p-12 text-center text-[var(--text-muted)]">Cargando línea base...</div>
              ) : errorCub ? (
                <div className="p-12 text-center text-[var(--status-error)] flex flex-col items-center">
                  <AlertTriangle size={32} className="mb-3 opacity-70" />
                  {errorCub}
                </div>
              ) : !cubicacion || cubicacion.insumosTotales.length === 0 ? (
                <div className="p-12 text-center text-[var(--text-muted)] flex flex-col items-center">
                  <AlertTriangle size={32} className="mb-3 opacity-50" />
                  No hay requerimientos en la línea base.
                  <span className="text-xs mt-1 block">Debes realizar y guardar una Cubicación primero.</span>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] max-h-[500px] overflow-y-auto">
                  {cubicacion.insumosTotales.map((ins, i) => (
                    <div key={i} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--bg-subtle)] transition-colors group">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-10 h-10 shrink-0 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-muted)]">
                          <Box size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[var(--text-primary)] text-sm break-words">{ins.material}</p>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">Unidad de medida: {ins.unidad}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-auto">
                        <div className="font-mono text-lg font-bold text-[var(--text-primary)] tracking-tight whitespace-nowrap tabular-nums">
                          {ins.cantidad.toLocaleString("es-CL")} <span className="text-xs text-[var(--text-muted)] font-sans">{ins.unidad}</span>
                        </div>
                        <div className="text-[10px] uppercase font-bold tracking-widest text-[var(--text-muted)] mt-1">
                          Requerido según cubicación
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </B2BPanel>
        </div>

        {/* STATUS PANEL */}
        <div className="space-y-6 min-w-0">
          <B2BPanel relleno="normal">
            <h3 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-4">
              Estado de Compras
            </h3>

            {errorCompras && (
              <p className="text-xs text-[var(--status-error)] mb-3">{errorCompras}</p>
            )}

            <div className="space-y-3">
              {filas.map((f) => {
                const clases =
                  "p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] flex items-center justify-between gap-3";
                const contenido = (
                  <>
                    <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)] min-w-0">
                      {f.icono} {f.label}
                    </div>
                    <div className="font-mono font-bold text-[var(--text-primary)] shrink-0 tabular-nums">
                      {f.valor === undefined ? "…" : f.valor}
                    </div>
                  </>
                );
                // Un rol sin acceso al módulo ve la cifra, pero no un enlace
                // que lo expulsaría al inicio.
                return f.href && puedeIrA(f.href) ? (
                  <Link key={f.label} href={f.href} className={`${clases} hover:border-[var(--border-strong)] transition-colors`}>
                    {contenido}
                  </Link>
                ) : (
                  <div key={f.label} className={clases}>
                    {contenido}
                  </div>
                );
              })}
            </div>
          </B2BPanel>
        </div>
      </div>
    </div>
  );
}
