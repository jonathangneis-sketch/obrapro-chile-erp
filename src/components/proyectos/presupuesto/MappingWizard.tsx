import React from 'react';
import type { MapeoColumnas } from '@/hooks/useImportadorPresupuesto';
import { B2BPanel } from "@/components/b2b/B2BPanel";

interface MappingWizardProps {
  headers: string[];
  mapeo: Partial<MapeoColumnas>;
  onMapeoChange: (nuevoMapeo: Partial<MapeoColumnas>) => void;
}

export function MappingWizard({ headers, mapeo, onMapeoChange }: MappingWizardProps) {
  const camposRequeridos = [
    { key: 'codigo', label: 'Código / Ítem', required: true },
    { key: 'descripcion', label: 'Descripción / Nombre Partida', required: true },
    { key: 'unidad', label: 'Unidad de Medida', required: false },
    { key: 'cantidad', label: 'Cantidad Total', required: true },
    { key: 'precioUnitario', label: 'Precio Unitario', required: true },
  ];

  const handleSelect = (key: keyof MapeoColumnas, value: string) => {
    onMapeoChange({ ...mapeo, [key]: value });
  };

  return (
    <B2BPanel className="overflow-hidden mt-6">
      <div className="bg-[var(--bg-elevated)] px-6 py-4 border-b border-[var(--border-default)]">
        <h3 className="text-cuerpo font-bold text-[var(--text-primary)]">Mapeo de Columnas</h3>
        <p className="text-caption text-[var(--text-secondary)] mt-2">
          Asocia las columnas de tu archivo CSV con los campos requeridos en OBRAPRO.
        </p>
      </div>
      <div className="p-4 @md:p-6">
        <div className="space-y-4">
          {camposRequeridos.map((campo) => (
            <div key={campo.key} className="grid grid-cols-1 @md:grid-cols-12 gap-2 @md:gap-4 items-center p-4 rounded-lg hover:bg-[var(--bg-elevated)] transition-colors">
              <div className="@md:col-span-4 flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-cuerpo font-medium text-[var(--text-primary)]">{campo.label}</span>
                {campo.required && (
                  <span className="text-caption font-bold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] uppercase">
                    Req
                  </span>
                )}
              </div>
              <div className="@md:col-span-8 min-w-0">
                <select
                  value={(mapeo[campo.key as keyof MapeoColumnas] as string) || ''}
                  onChange={(e) => handleSelect(campo.key as keyof MapeoColumnas, e.target.value)}
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] text-cuerpo rounded-lg px-4 py-2 outline-none focus:border-[var(--status-info)] text-[var(--text-primary)]"
                >
                  <option value="">-- No mapeado --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      Columna CSV: {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>
    </B2BPanel>
  );
}
