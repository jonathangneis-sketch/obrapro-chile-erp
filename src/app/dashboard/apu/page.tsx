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
              className="flex min-w-0 items-center justify-center gap-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] font-bold px-4 py-2.5 transition-all text-sm whitespace-nowrap"
            >
              <Plus size={16} aria-hidden /> NUEVO RECURSO
            </Link>
            <Link
              href="/dashboard/apu/nuevo"
              className="flex min-w-0 items-center justify-center gap-2 bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] font-bold px-4 py-2.5 transition-all shadow-lg shadow-[color:color-mix(in_srgb,var(--status-info)_20%,transparent)] text-sm whitespace-nowrap"
            >
              <Plus size={16} aria-hidden /> CREAR APU
            </Link>
          </>
        }
      />

      {error && (
        <div className="max-w-[1400px] mx-auto w-full p-4 text-sm font-medium border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)]">
          {error}
        </div>
      )}

      <div className="max-w-[1400px] mx-auto w-full grid grid-cols-1 @md:grid-cols-2 @5xl:grid-cols-4 gap-4">
        {/* KPI Cards */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-sm flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center shrink-0">
            <Box size={24} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-black text-[var(--text-primary)]">
              {stats.materiales}
            </p>
            <p className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
              Materiales
            </p>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-sm flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)] flex items-center justify-center shrink-0">
            <Hammer size={24} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-black text-[var(--text-primary)]">
              {stats.manoObra}
            </p>
            <p className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
              Mano de Obra
            </p>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-sm flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center shrink-0">
            <Truck size={24} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-black text-[var(--text-primary)]">
              {stats.equipos}
            </p>
            <p className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
              Equipos/Maq.
            </p>
          </div>
        </div>
        <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-2xl p-5 shadow-sm flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_20%,transparent)] text-[var(--status-info)] flex items-center justify-center shrink-0">
            <LayoutGrid size={24} aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-black text-[var(--status-info)]">
              {stats.apusActivos}
            </p>
            <p className="text-[11px] font-bold text-[color-mix(in_srgb,var(--status-info)_70%,transparent)] uppercase tracking-wider">
              APUs Ensamblados
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto w-full grid grid-cols-1 @6xl:grid-cols-2 gap-8">
        {/* Catálogo de Recursos (Base) */}
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-[var(--border-subtle)] flex justify-between items-center bg-[var(--bg-elevated)]">
            <h2 className="text-sm font-bold flex items-center gap-2">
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
              <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                Cargando…
              </div>
            ) : recursos.length === 0 ? (
              <div className="p-12 text-center text-[var(--text-muted)]">
                <Box
                  size={32}
                  className="mx-auto mb-3 opacity-30"
                  aria-hidden
                />
                <p className="text-sm">
                  No hay materiales ni mano de obra registrados.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[480px] text-sm text-left">
                <thead className="text-xs text-[var(--text-muted)] bg-[var(--bg-surface)] sticky top-0">
                  <tr>
                    <th className="px-5 py-3 font-mono uppercase tracking-wider text-[10px] font-medium">
                      Cód.
                    </th>
                    <th className="px-5 py-3 font-mono uppercase tracking-wider text-[10px] font-medium">
                      Descripción
                    </th>
                    <th className="px-5 py-3 font-mono uppercase tracking-wider text-[10px] font-medium text-center">
                      Unidad
                    </th>
                    <th className="px-5 py-3 font-mono uppercase tracking-wider text-[10px] font-medium text-right">
                      Precio Base
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {recursos.map((r) => (
                    <tr key={r.id} className="hover:bg-[var(--bg-elevated)]">
                      <td className="px-5 py-3 font-mono text-xs text-[var(--text-muted)]">
                        {r.codigo}
                      </td>
                      <td className="px-5 py-3 font-medium text-[var(--text-primary)] break-words">
                        {r.descripcion}
                        <span className="block text-[10px] text-[var(--text-muted)] uppercase mt-0.5">
                          {r.categoria}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-center text-[var(--text-muted)]">
                        {r.unidad}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-medium text-[var(--status-info)] whitespace-nowrap tabular-nums">
                        {formatMoney(r.precioBase)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Listado de APUs (Ensamblados) */}
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-[var(--border-subtle)] flex justify-between items-center bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)]">
            <h2 className="text-sm font-bold flex items-center gap-2 text-[var(--status-info)]">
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
              <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                Cargando…
              </div>
            ) : apus.length === 0 ? (
              <div className="p-12 text-center text-[var(--text-muted)]">
                <Activity
                  size={32}
                  className="mx-auto mb-3 opacity-30"
                  aria-hidden
                />
                <p className="text-sm">
                  No has ensamblado ninguna partida aún.
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[480px] text-sm text-left">
                <thead className="text-xs text-[var(--text-muted)] bg-[var(--bg-surface)] sticky top-0">
                  <tr>
                    <th className="px-5 py-3 font-mono uppercase tracking-wider text-[10px] font-medium">
                      Partida
                    </th>
                    <th className="px-5 py-3 font-mono uppercase tracking-wider text-[10px] font-medium text-center">
                      Unidad
                    </th>
                    <th className="px-5 py-3 font-mono uppercase tracking-wider text-[10px] font-medium text-center">
                      Rend.
                    </th>
                    <th className="px-5 py-3 font-mono uppercase tracking-wider text-[10px] font-medium text-right">
                      Costo Directo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {apus.map((a) => (
                    <tr
                      key={a.id}
                      className="hover:bg-[color-mix(in_srgb,var(--status-info)_50%,transparent)] cursor-pointer"
                    >
                      <td className="px-5 py-3 min-w-0 break-words">
                        <p className="font-bold text-[var(--text-primary)]">
                          {a.descripcion}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">
                          {a.codigo}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-center text-[var(--text-muted)]">
                        {a.unidad}
                      </td>
                      <td className="px-5 py-3 text-center text-[var(--text-muted)] text-xs">
                        {a.rendimientoDiario} {a.unidadRendimiento}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                        {formatMoney(a.costoDirecto)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
