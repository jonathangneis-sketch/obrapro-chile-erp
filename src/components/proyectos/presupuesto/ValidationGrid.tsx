import React from 'react';
import type { MapeoColumnas } from '@/hooks/useImportadorPresupuesto';

interface ValidationGridProps {
  previewData: any[];
  mapeo: Partial<MapeoColumnas>;
}

export function ValidationGrid({ previewData, mapeo }: ValidationGridProps) {
  if (!previewData || previewData.length === 0) return null;

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden mt-6">
      <div className="bg-[var(--bg-elevated)] px-6 py-4 border-b border-[var(--border-default)] flex flex-wrap justify-between items-center gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Previsualización (Primeras 5 filas)</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Verifica que los datos se extraigan correctamente según tu mapeo.
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left border-collapse">
          <thead>
            <tr className="bg-[var(--bg-base)] text-[10px] uppercase font-black tracking-widest text-[var(--text-secondary)]">
              <th className="p-4 border-b border-[var(--border-default)]">Código</th>
              <th className="p-4 border-b border-[var(--border-default)]">Descripción</th>
              <th className="p-4 border-b border-[var(--border-default)]">Unidad</th>
              <th className="p-4 border-b border-[var(--border-default)]">Cantidad</th>
              <th className="p-4 border-b border-[var(--border-default)]">P. Unitario</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)]">
            {previewData.slice(0, 5).map((row, idx) => {
              const codigo = row[mapeo.codigo as string] || '-';
              const desc = row[mapeo.descripcion as string] || '-';
              const unidad = mapeo.unidad ? row[mapeo.unidad] || '-' : '-';
              const cant = row[mapeo.cantidad as string] || '-';
              const pu = row[mapeo.precioUnitario as string] || '-';

              return (
                <tr key={idx} className="hover:bg-[var(--bg-elevated)] transition-colors text-xs text-[var(--text-primary)]">
                  <td className="p-4 font-mono text-[11px]">{codigo}</td>
                  <td className="p-4 truncate max-w-[200px]">{desc}</td>
                  <td className="p-4">{unidad}</td>
                  <td className="p-4 font-mono text-right whitespace-nowrap tabular-nums">{cant}</td>
                  <td className="p-4 font-mono text-right whitespace-nowrap tabular-nums">{pu}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
