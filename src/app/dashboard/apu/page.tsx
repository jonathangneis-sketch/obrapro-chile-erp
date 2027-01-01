"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Database,
  Box,
  Hammer,
  Truck,
  Activity,
  LayoutGrid,
} from "lucide-react";
import {
  getResourcesAction,
  getApusAction,
} from "@/lib/services/apuClientService";
import { useAuth } from "@/contexts/AuthContext";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { Resource, APU } from "@/types/apu";

export default function APUMaestroPage() {
  const { sesion } = useAuth();
  const [recursos, setRecursos] = useState<Resource[]>([]);
  const [apus, setApus] = useState<APU[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sesion?.organizationId) return;
    let cancelado = false;
    (async () => {
      const [resRecursos, resApus] = await Promise.all([
        getResourcesAction(),
        getApusAction(),
      ]);
      if (cancelado) return;
      setRecursos(
        resRecursos.success && resRecursos.data ? resRecursos.data : [],
      );
      setApus(resApus.success && resApus.data ? (resApus.data as APU[]) : []);
      setError(
        !resRecursos.success || !resApus.success
          ? "No se pudo cargar el maestro de APUs. Reintenta en unos segundos."
          : null,
      );
      setCargando(false);
    })();
    return () => {
      cancelado = true;
    };
  }, [sesion?.organizationId]);

  const formatMoney = (amount: number) => formatCLPCanonical(amount);

  const stats = {
    materiales: recursos.filter((r) => r.categoria === "MATERIAL").length,
    manoObra: recursos.filter((r) => r.categoria === "MANO_OBRA").length,
    equipos: recursos.filter((r) => r.categoria === "EQUIPO").length,
    apusActivos: apus.length,
  };

  return (
    <div className="flex flex-col gap-8 p-4 @xl:p-6 @3xl:p-8 min-h-full bg-[var(--bg-elevated)]">
      <EncabezadoPagina
        className="max-w-[1400px] mx-auto w-full mb-0!"
        seccion="Ingeniería y costos"
        icono={Database}
        titulo="Maestro de APUs"
        descripcion="Catálogo centralizado de recursos (materiales, mano de obra, equipos) y análisis de precios unitarios."
        acciones={
          <>
            <Link
              href="/dashboard/apu/recursos/nuevo"
              className="flex min-w-0 items-center justify-center gap-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-secondary)] font-bold px-4 py-2 transition-colors text-cuerpo whitespace-nowrap"
            >
              <Plus size={16} aria-hidden /> Nuevo recurso
            </Link>
            <Link
              href="/dashboard/apu/nuevo"
              className="flex min-w-0 items-center justify-center gap-2 bg-[var(--text-primary)] hover:opacity-90 text-[var(--bg-surface)] font-bold px-4 py-2 transition-opacity text-cuerpo whitespace-nowrap"
            >
              <Plus size={16} aria-hidden /> Crear APU
            </Link>
          </>
        }
      />

      {error && (
        <div className="max-w-[1400px] mx-auto w-full p-4 text-cuerpo font-medium border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)]">
          {error}
        </div>
      )}

      <div className="max-w-[1400px] mx-auto w-full grid grid-cols-1 @md:grid-cols-2 @5xl:grid-cols-4 gap-4">
        {/* KPI Cards */}
        <B2BPanel relleno="normal" className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[var(--bg-relleno)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
            <Box size={24} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-titulo font-bold text-[var(--text-primary)]">
              {stats.materiales}
            </p>
            <p className="text-caption font-medium text-[var(--text-secondary)]">
              Materiales
            </p>
          </div>
        </B2BPanel>
        <B2BPanel relleno="normal" className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[var(--bg-relleno)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
            <Hammer size={24} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-titulo font-bold text-[var(--text-primary)]">
              {stats.manoObra}
            </p>
            <p className="text-caption font-medium text-[var(--text-secondary)]">
              Mano de Obra
            </p>
          </div>
        </B2BPanel>
        <B2BPanel relleno="normal" className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[var(--bg-relleno)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
            <Truck size={24} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-titulo font-bold text-[var(--text-primary)]">
              {stats.equipos}
            </p>
            <p className="text-caption font-medium text-[var(--text-secondary)]">
              Equipos/Maq.
            </p>
          </div>
        </B2BPanel>
        <B2BPanel relleno="normal" className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[var(--bg-relleno)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
            <LayoutGrid size={24} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-titulo font-bold text-[var(--text-primary)]">
              {stats.apusActivos}
            </p>
            <p className="text-caption font-medium text-[var(--text-secondary)]">
              APUs Ensamblados
            </p>
          </div>
        </B2BPanel>
      </div>

      <div className="max-w-[1400px] mx-auto w-full grid grid-cols-1 @6xl:grid-cols-2 gap-8">
        {/* Catálogo de Recursos (Base) */}
        <B2BPanel className="overflow-hidden flex flex-col">
          <div className="p-6 border-b border-[var(--border-subtle)] flex justify-between items-center bg-[var(--bg-elevated)]">
            <h2 className="text-cuerpo font-bold flex items-center gap-2">
              <Database
                size={16}
                className="text-[var(--text-muted)]"
                aria-hidden
              />{" "}
              Catálogo de Recursos Base
            </h2>
          </div>
          <div className="flex-1 overflow-auto max-h-[600px]">
            {cargando ? (
              <div className="p-8 text-center text-cuerpo text-[var(--text-muted)]">
                Cargando…
              </div>
            ) : recursos.length === 0 ? (
              <div className="p-12 text-center text-[var(--text-muted)]">
                <Box
                  size={32}
                  className="mx-auto mb-4 opacity-30"
                  aria-hidden
                />
                <p className="text-cuerpo">
                  No hay materiales ni mano de obra registrados.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[480px] text-cuerpo text-left">
                <thead className="text-caption text-[var(--text-muted)] bg-[var(--bg-surface)] sticky top-0">
                  <tr>
                    <th className="px-6 py-4 font-mono uppercase tracking-wider text-caption font-medium">
                      Cód.
                    </th>
                    <th className="px-6 py-4 font-mono uppercase tracking-wider text-caption font-medium">
                      Descripción
                    </th>
                    <th className="px-6 py-4 font-mono uppercase tracking-wider text-caption font-medium text-center">
                      Unidad
                    </th>
                    <th className="px-6 py-4 font-mono uppercase tracking-wider text-caption font-medium text-right">
                      Precio Base
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {recursos.map((r) => (
                    <tr key={r.id} className="hover:bg-[var(--bg-elevated)]">
                      <td className="px-6 py-4 font-mono text-caption text-[var(--text-muted)]">
                        {r.codigo}
                      </td>
                      <td className="px-6 py-4 font-medium text-[var(--text-primary)] break-words">
                        {r.descripcion}
                        <span className="block text-caption text-[var(--text-muted)] uppercase mt-2">
                          {r.categoria}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center text-[var(--text-muted)]">
                        {r.unidad}
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-medium text-[var(--status-info)] whitespace-nowrap tabular-nums">
                        {formatMoney(r.precioBase)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </B2BPanel>

        {/* Listado de APUs (Ensamblados) */}
        <B2BPanel className="overflow-hidden flex flex-col">
          <div className="p-6 border-b border-[var(--border-subtle)] flex justify-between items-center bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)]">
            <h2 className="text-cuerpo font-bold flex items-center gap-2 text-[var(--status-info)]">
              <LayoutGrid
                size={16}
                className="text-[var(--status-info)]"
                aria-hidden
              />{" "}
              APUs (Análisis de Precios Unitarios)
            </h2>
          </div>
          <div className="flex-1 overflow-auto max-h-[600px]">
            {cargando ? (
              <div className="p-8 text-center text-cuerpo text-[var(--text-muted)]">
                Cargando…
              </div>
            ) : apus.length === 0 ? (
              <div className="p-12 text-center text-[var(--text-muted)]">
                <Activity
                  size={32}
                  className="mx-auto mb-4 opacity-30"
                  aria-hidden
                />
                <p className="text-cuerpo">
                  No has ensamblado ninguna partida aún.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[480px] text-cuerpo text-left">
                <thead className="text-caption text-[var(--text-muted)] bg-[var(--bg-surface)] sticky top-0">
                  <tr>
                    <th className="px-6 py-4 font-mono uppercase tracking-wider text-caption font-medium">
                      Partida
                    </th>
                    <th className="px-6 py-4 font-mono uppercase tracking-wider text-caption font-medium text-center">
                      Unidad
                    </th>
                    <th className="px-6 py-4 font-mono uppercase tracking-wider text-caption font-medium text-center">
                      Rend.
                    </th>
                    <th className="px-6 py-4 font-mono uppercase tracking-wider text-caption font-medium text-right">
                      Costo Directo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {apus.map((a) => (
                    <tr
                      key={a.id}
                      className="hover:bg-[var(--bg-elevated)]"
                    >
                      <td className="px-6 py-4 min-w-0 break-words">
                        <Link
                          href={`/dashboard/apus/${a.id}`}
                          className="font-bold text-[var(--text-primary)] underline-offset-2 hover:underline"
                        >
                          {a.descripcion || "APU sin nombre"}
                        </Link>
                        <p className="text-caption text-[var(--text-muted)] font-mono mt-2">
                          {a.codigo}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-center text-[var(--text-muted)]">
                        {a.unidad}
                      </td>
                      <td className="px-6 py-4 text-center text-[var(--text-muted)] text-caption">
                        {a.rendimientoDiario} {a.unidadRendimiento}
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                        {formatMoney(a.costoDirecto)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </B2BPanel>
      </div>
    </div>
  );
}
