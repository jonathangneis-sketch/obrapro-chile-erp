"use client";
import { toast } from "sonner";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useState, useEffect } from "react";
import { Search, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhApplicationService } from "@/lib/services/rrhhApplicationService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { B2BPanel } from "@/components/b2b/B2BPanel";

const fmt = (n: number) => formatCLPCanonical(n);

export default function TabRemuneraciones({
  trabajadorId,
}: {
  trabajadorId: string;
}) {
  const { sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  const [liquidaciones, setLiquidaciones] = useState<LiquidacionSueldo[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function loadData() {
      if (!sesion?.organizationId) return;
      try {
        setLoading(true);
        const data =
          await rrhhApplicationService.listLiquidacionesPorTrabajador(
            trabajadorId,
            sesion.organizationId,
          );
        setLiquidaciones(data);
      } catch (error) {
        console.error("Error al cargar liquidaciones:", error);
        toast.error("No se pudieron cargar las liquidaciones. Recarga la página.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [trabajadorId, sesion?.organizationId]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={22} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  const filtered = liquidaciones.filter((liq) => {
    if (!search) return true;
    return liq.periodo.includes(search);
  });

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-titulo font-bold text-[var(--text-primary)]">
            Remuneraciones
          </h3>
          <p className="text-cuerpo text-[var(--text-secondary)]">
            Listado de liquidaciones de sueldo reales
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-cuerpo font-semibold text-[var(--text-secondary)]">
            Búsqueda (Periodo):
          </span>
          <div className="relative min-w-0">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              size={14}
            />
            <input aria-label="Buscar trabajador"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-md text-cuerpo focus:border-[var(--status-info)] outline-none"
              placeholder="Ej: 2026-07"
            />
          </div>
        </div>
      </div>

      <B2BPanel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-cuerpo whitespace-nowrap">
            <thead className="bg-[var(--bg-base)]/80 border-b border-[var(--border-default)]">
              <tr>
                <th className="px-4 py-4 font-bold text-[var(--text-primary)]">
                  Periodo
                </th>
                <th className="px-4 py-4 font-bold text-[var(--text-primary)]">
                  Sueldo Base
                </th>
                <th className="px-4 py-4 font-bold text-[var(--text-primary)]">
                  No Imponible
                </th>
                <th className="px-4 py-4 font-bold text-[var(--text-primary)]">
                  Días trabajados
                </th>
                <th className="px-4 py-4 font-bold text-[var(--text-primary)]">
                  Horas Extras (hrs)
                </th>
                <th className="px-4 py-4 font-bold text-[var(--text-primary)]">
                  Sueldo Líquido
                </th>
                <th className="px-4 py-4 font-bold text-[var(--text-primary)] text-right">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-[var(--text-secondary)]"
                  >
                    No hay liquidaciones registradas.
                  </td>
                </tr>
              ) : (
                filtered.map((liq) => (
                  <tr
                    key={liq.id}
                    className="hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <td className="px-4 py-4 font-semibold text-[var(--status-info)]">
                      {liq.periodo}
                    </td>
                    <td className="px-4 py-4 font-bold text-[var(--text-primary)] tabular-nums">
                      {fmt(liq.sueldoBase)}
                    </td>
                    <td className="px-4 py-4 font-bold text-[var(--text-primary)] tabular-nums">
                      {fmt(liq.totalNoImponible ?? 0)}
                    </td>
                    <td className="px-4 py-4 font-bold text-[var(--text-primary)] tabular-nums">
                      {liq.diasTrabajados ?? 30}
                    </td>
                    <td className="px-4 py-4 font-bold text-[var(--text-primary)] tabular-nums">
                      {liq.horasExtrasHoras ?? 0}
                    </td>
                    <td className="px-4 py-4 font-black text-[var(--status-success)] tabular-nums">
                      {fmt(liq.alcanceLiquido)}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className="px-2 py-1 bg-[var(--bg-base)] text-[var(--text-secondary)] rounded border border-[var(--border-subtle)] text-caption font-bold capitalize">
                        {liq.estado}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-4 border-t border-[var(--border-default)] flex items-center justify-between gap-4 bg-[var(--bg-base)]/50">
          <div className="text-caption font-medium text-[var(--text-secondary)]">
            Mostrando {filtered.length} registros
          </div>
        </div>
      </B2BPanel>
    </div>
  );
}
