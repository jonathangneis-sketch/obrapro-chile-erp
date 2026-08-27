"use client";

import React, { useState } from "react";
import { Search, Loader2 } from "lucide-react";

export default function TabRemuneraciones({ trabajadorId }: { trabajadorId: string }) {
  const [loading, setLoading] = useState(false);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={22} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-[var(--text-primary)]">Remuneraciones</h3>
          <p className="text-sm text-[var(--text-secondary)]">Listado de liquidaciones de sueldo</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--text-secondary)]">Periodo:</span>
          <select className="pl-3 pr-8 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-md text-sm outline-none">
            <option>2026</option>
            <option>2025</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end mb-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--text-secondary)]">Búsqueda en resultados:</span>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
            <input type="text" className="pl-8 pr-3 py-1.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-md text-sm focus:border-blue-500 outline-none" />
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-[var(--bg-base)]/80 border-b border-[var(--border-default)]">
              <tr>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Año</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Mes</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Cargo</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Sueldo Base</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Colación</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Movilización</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Días trabajados</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Horas Extras</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)]">Sueldo Líquido</th>
                <th className="px-4 py-3 font-bold text-[var(--text-primary)] text-right">Opción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              <tr className="hover:bg-[var(--bg-elevated)] transition-colors">
                <td className="px-4 py-3 font-medium text-[var(--text-secondary)] tabular-nums">2026</td>
                <td className="px-4 py-3 font-semibold text-blue-600">Julio</td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">Técnico</td>
                <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">$553.553</td>
                <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">$0</td>
                <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">$0</td>
                <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">30</td>
                <td className="px-4 py-3 font-bold text-[var(--text-primary)] tabular-nums">0</td>
                <td className="px-4 py-3 font-black text-emerald-600 dark:text-emerald-400 tabular-nums">$460.500</td>
                <td className="px-4 py-3 text-right">
                  <button className="px-3 py-1.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors text-xs font-bold">
                    Ver Liquidación
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-[var(--border-default)] flex items-center justify-between gap-4 bg-[var(--bg-base)]/50">
          <div className="text-xs font-medium text-[var(--text-secondary)]">
            Mostrando 1 a 1 de 1 registros
          </div>
          <div className="flex items-center gap-1">
            <button className="px-3 py-1 rounded border border-[var(--border-default)] text-xs font-semibold text-blue-600 disabled:opacity-50" disabled>Primero</button>
            <button className="px-3 py-1 rounded border border-[var(--border-default)] text-xs font-semibold text-blue-600 disabled:opacity-50" disabled>Anterior</button>
            <button className="px-3 py-1 rounded border border-blue-500 bg-blue-600 text-white text-xs font-bold shadow-sm">1</button>
            <button className="px-3 py-1 rounded border border-[var(--border-default)] text-xs font-semibold text-blue-600 disabled:opacity-50" disabled>Siguiente</button>
            <button className="px-3 py-1 rounded border border-[var(--border-default)] text-xs font-semibold text-blue-600 disabled:opacity-50" disabled>Último</button>
          </div>
        </div>
      </div>
    </div>
  );
}
