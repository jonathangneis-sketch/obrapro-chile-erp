'use client';

import React from 'react';
import { ProjectSummary } from '@/types/finance';

export default function ProjectsTable({ projects }: { projects: ProjectSummary[] }) {
  const formatCLP = (value: number) => 
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value);

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden shadow-sm">
      <div className="px-6 py-5 border-b border-[var(--border-default)]">
        <h3 className="text-sm font-black uppercase tracking-widest text-[var(--text-secondary)]">
          Proyectos Activos
        </h3>
      </div>
      
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[var(--bg-base)] text-[10px] uppercase tracking-widest text-[var(--text-secondary)] font-black border-b border-[var(--border-default)]">
              <th className="px-6 py-3">Proyecto</th>
              <th className="px-6 py-3 text-right">Presupuesto</th>
              <th className="px-6 py-3 text-right">Ejecutado</th>
              <th className="px-6 py-3 text-center">Avance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)] text-sm">
            {projects.map((p) => (
              <tr key={p.id} className="hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer group">
                <td className="px-6 py-4 font-bold text-[var(--text-primary)]">
                  {p.name}
                  <div className="text-[10px] font-mono text-[var(--text-muted)] mt-1">{p.id}</div>
                </td>
                <td className="px-6 py-4 text-right font-mono text-[var(--text-secondary)]">
                  {formatCLP(p.budget)}
                </td>
                <td className="px-6 py-4 text-right font-mono text-[var(--status-success)] font-bold">
                  {formatCLP(p.spent)}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3 justify-center">
                    <div className="w-full max-w-[80px] h-2 bg-[var(--bg-base)] rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-[var(--status-info)] rounded-full" 
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-[var(--status-info)] min-w-[2ch]">
                      {p.progress}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
