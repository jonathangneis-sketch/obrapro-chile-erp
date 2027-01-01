import React from 'react';
import type { MapeoColumnas } from '@/hooks/useImportadorPresupuesto';
import { B2BPanel } from "@/components/b2b/B2BPanel";

interface ValidationGridProps {
  previewData: Array<Record<string, unknown>>;
  mapeo: Partial<MapeoColumnas>;
}

export function ValidationGrid({ previewData, mapeo }: ValidationGridProps) {
  if (!previewData || previewData.length === 0) return null;

  return (
    <B2BPanel className="overflow-hidden mt-6">
      <div className="bg-[var(--bg-elevated)] px-6 py-4 border-b border-[var(--border-default)] flex flex-wrap justify-between items-center gap-2">
        <div>
          <h3 className="text-cuerpo font-bold text-[var(--text-primary)]">Previsualización (Primeras 5 filas)</h3>
          <p className="text-caption text-[var(--text-secondary)] mt-2">
            Verifica que los datos se extraigan correctamente según tu mapeo.
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left border-collapse">
          <thead>
            <tr className="bg-[var(--bg-base)] text-caption uppercase font-black tracking-widest text-[var(--text-secondary)]">
              <th className="p-4 border-b border-[var(--border-default)]">Código</th>
              <th className="p-4 border-b border-[var(--border-default)]">Descripción</th>
              <th className="p-4 border-b border-[var(--border-default)]">Unidad</th>
              <th className="p-4 border-b border-[var(--border-default)]">Cantidad</th>
              <th className="p-4 border-b border-[var(--border-default)]">P. Unitario</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)]">
            {previewData.slice(0, 5).map((row, idx) => {
              const codigo = String(row[mapeo.codigo as string] || '-');
              const desc = String(row[mapeo.descripcion as string] || '-');
              const unidad = mapeo.unidad ? String(row[mapeo.unidad] || '-') : '-';
              const cant = String(row[mapeo.cantidad as string] || '-');
              const pu = String(row[mapeo.precioUnitario as string] || '-');

              return (
                <tr key={idx} className="hover:bg-[var(--bg-elevated)] transition-colors text-caption text-[var(--text-primary)]">
                  <td className="p-4 font-mono text-caption">{codigo}</td>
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
    </B2BPanel>
  );
}
