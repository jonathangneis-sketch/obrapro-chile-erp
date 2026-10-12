"use client";

import React, { useMemo } from "react";
import {
  useLicitacionesStore,
  Oportunidad,
} from "@/lib/stores/useLicitacionesStore";
import { formatCLPCompacto } from "@/lib/utils/formatoMoneda";
import { diasHastaFecha } from "@/lib/utils/fechaChile";
import { Map, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

function diasHasta(fechaISO: string): number {
  return diasHastaFecha(fechaISO) ?? 999;
}

const fmtMillones = (n: number) => formatCLPCompacto(n);

function RadarRow({ op, onClick }: { op: Oportunidad; onClick: () => void }) {
  const dias = diasHasta(op.fechaCierre);
  return (
    <tr
      onClick={onClick}
      className="group hover:bg-[color-mix(in_srgb,var(--primary)_4%,transparent)] cursor-pointer transition-colors border-b border-[var(--border-subtle)] last:border-0"
    >
      <td className="px-5 py-4 align-top">
        <span className="font-mono text-[11px] font-black text-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] px-2 py-1 rounded border border-[color-mix(in_srgb,var(--primary)_20%,transparent)]">
          {op.id}
        </span>
      </td>
      <td className="px-5 py-4 align-top">
        <p className="font-bold text-sm text-[var(--text-primary)] max-w-[320px] line-clamp-2 group-hover:text-[var(--primary)] transition-colors leading-snug">
          {op.objeto}
        </p>
        <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-medium text-[var(--text-muted)] truncate max-w-[320px]">
          <Map size={11} className="text-[var(--text-muted)] shrink-0" />
          {op.organismo}
        </div>
      </td>
      <td className="px-5 py-4 align-top">
        <span className="text-[10px] font-black px-2 py-1 rounded-md bg-[var(--bg-base)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
          {op.tipo}
        </span>
      </td>
      <td className="px-5 py-4 align-top font-black font-mono text-[var(--text-primary)] text-sm tracking-tight whitespace-nowrap">
        {fmtMillones(op.monto)}
      </td>
      <td className="px-5 py-4 align-top">
        <div className="flex items-center gap-2 mb-1">
          <Clock size={12} className="text-[var(--text-muted)] shrink-0" />
          <span
            className={cn(
              "font-mono text-xs font-bold",
              dias <= 1
                ? "text-[var(--status-error)]"
                : dias <= 3
                  ? "text-[var(--status-warning)]"
                  : "text-[var(--text-secondary)]",
            )}
          >
            {dias < 0 ? "Cerrada" : `${dias}d`}
          </span>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] font-mono">
          {new Date(op.fechaCierre).toLocaleDateString("es-CL", {
            day: "2-digit",
            month: "short",
          })}
        </p>
      </td>
      <td className="px-5 py-4 align-top">
        <div className="w-24">
          <div className="h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden mb-1.5">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                op.matchScore >= 90
                  ? "bg-[var(--status-success)]"
                  : "bg-[var(--primary)]",
              )}
              style={{ width: `${op.matchScore}%` }}
            />
          </div>
          <span
            className={cn(
              "text-[10px] font-black",
              op.matchScore >= 90
                ? "text-[var(--status-success)]"
                : "text-[var(--text-muted)]",
            )}
          >
            {op.matchScore}% Match
          </span>
        </div>
      </td>
      <td className="px-5 py-4 align-top text-right">
        <span className="px-2.5 py-1 rounded-md bg-[var(--bg-base)] text-[var(--text-secondary)] font-bold text-[10px] uppercase tracking-widest border border-[var(--border-subtle)]">
          {op.etapaLocal}
        </span>
      </td>
    </tr>
  );
}

export function RadarView({
  onSelect,
}: {
  onSelect: (op: Oportunidad) => void;
}) {
  const { oportunidades, filtros } = useLicitacionesStore();

  const opsFiltradas = useMemo(() => {
    const q = filtros.buscar.toLowerCase();
    return oportunidades.filter((op) => {
      const matchQ =
        !q ||
        op.objeto.toLowerCase().includes(q) ||
        op.organismo.toLowerCase().includes(q) ||
        op.id.toLowerCase().includes(q);
      const matchTipo =
        !filtros.tipo || filtros.tipo === "todos" || op.tipo === filtros.tipo;
      const matchRegion =
        !filtros.region ||
        filtros.region === "todas" ||
        op.region?.includes(filtros.region);
      const matchScore = !filtros.scoreMin || op.matchScore >= filtros.scoreMin;
      const matchUrgentes =
        !filtros.urgentesOnly || diasHasta(op.fechaCierre) <= 3;
      return matchQ && matchTipo && matchRegion && matchScore && matchUrgentes;
    });
  }, [oportunidades, filtros]);

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm">
      {/* Toolbar radar */}
      <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 bg-[color-mix(in_srgb,var(--bg-elevated)_30%,transparent)]">
        <div className="flex min-w-0 gap-2 overflow-x-auto custom-scrollbar">
          {[
            "MOP",
            "MINVU",
            "SERVIU",
            "Municipalidades",
            "> 100M",
            "> 500M",
          ].map((tag) => (
            <button
              key={tag}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-base)] hover:text-[var(--text-primary)] shrink-0 transition-colors"
            >
              {tag}
            </button>
          ))}
        </div>
        <div className="text-[11px] text-[var(--text-muted)] font-mono font-black uppercase tracking-wider shrink-0 bg-[var(--bg-base)] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)]">
          {opsFiltradas.length} resultados
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm whitespace-nowrap">
          <thead className="bg-[var(--bg-surface)] border-b border-[var(--border-strong)]">
            <tr>
              {[
                "ID Licitación",
                "Proyecto y Organismo",
                "Tipo",
                "Presupuesto",
                "Días / Cierre",
                "Match IA",
                "Status",
              ].map((h) => (
                <th
                  key={h}
                  className="px-5 py-4 font-black text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)] bg-[var(--bg-base)]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {opsFiltradas.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-20 text-center">
                  <p className="text-sm font-medium text-[var(--text-muted)]">
                    Sin resultados. Ajusta los filtros o sincroniza con Mercado
                    Público.
                  </p>
                </td>
              </tr>
            ) : (
              opsFiltradas.map((op) => (
                <RadarRow key={op.id} op={op} onClick={() => onSelect(op)} />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
