'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ImportMapping, ResourceType } from '@/types/import';
import { validateMapping } from '@/lib/import/parser';

const SYSTEM_FIELDS: Record<ResourceType, { value: string; label: string; required: boolean }[]> = {
  material: [
    { value: 'codigo', label: 'Código', required: true },
    { value: 'descripcion', label: 'Descripción', required: true },
    { value: 'unidad', label: 'Unidad', required: true },
    { value: 'categoria', label: 'Categoría', required: false },
    { value: 'precio_unitario', label: 'Precio Unitario', required: false },
    { value: 'proveedor', label: 'Proveedor', required: false },
  ],
  mano_obra: [
    { value: 'codigo', label: 'Código', required: true },
    { value: 'descripcion', label: 'Descripción', required: true },
    { value: 'unidad', label: 'Unidad', required: true },
    { value: 'costo_hora', label: 'Costo por Hora', required: true },
    { value: 'especialidad', label: 'Especialidad', required: false },
    { value: 'costo_carga_social', label: 'Carga Social', required: false },
  ],
  equipo: [
    { value: 'codigo', label: 'Código', required: true },
    { value: 'descripcion', label: 'Descripción', required: true },
    { value: 'unidad', label: 'Unidad', required: true },
    { value: 'costo_hora', label: 'Costo por Hora', required: true },
    { value: 'tipo', label: 'Tipo', required: false },
    { value: 'costo_mantencion', label: 'Costo Mantención', required: false },
  ],
  servicio: [
    { value: 'codigo', label: 'Código', required: true },
    { value: 'descripcion', label: 'Descripción', required: true },
    { value: 'unidad', label: 'Unidad', required: true },
    { value: 'categoria', label: 'Categoría', required: false },
    { value: 'precio_unitario', label: 'Precio Unitario', required: false },
  ],
};

interface MappingStepProps {
  mapping: ImportMapping;
  resourceType: ResourceType;
  onConfirm: (mapping: ImportMapping) => void;
  onCancel: () => void;
}

export function MappingStep({ mapping, resourceType, onConfirm, onCancel }: MappingStepProps) {
  const [currentMapping, setCurrentMapping] = useState<ImportMapping>(mapping);
  const systemFields = SYSTEM_FIELDS[resourceType];
  const validation = validateMapping(currentMapping, resourceType);

  const handleFieldChange = (excelColumn: string, systemField: string | null) => {
    setCurrentMapping(prev => ({
      ...prev,
      columns: prev.columns.map(col =>
        col.excelColumn === excelColumn
          ? { ...col, systemField }
          : col
      ),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
        <p className="text-sm text-zinc-400">
          Archivo: <span className="font-mono text-zinc-200">{mapping.fileName}</span>
        </p>
        <p className="text-sm text-zinc-400">
          Filas detectadas: <span className="font-mono text-zinc-200">{mapping.totalRows}</span>
        </p>
      </div>

      <div className="border border-zinc-800 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-zinc-900 border-b border-zinc-800">
            <tr>
              <th className="text-left p-3 font-medium">Columna Excel</th>
              <th className="text-left p-3 font-medium">Preview</th>
              <th className="text-left p-3 font-medium">Mapear a Campo</th>
            </tr>
          </thead>
          <tbody>
            {currentMapping.columns.map((col) => (
              <tr key={col.excelColumn} className="border-b border-zinc-800">
                <td className="p-3 font-mono text-zinc-300">
                  {col.excelColumn}
                </td>
                <td className="p-3 text-zinc-500 text-xs">
                  {col.sampleValues.slice(0, 2).map((v, i) => (
                    <div key={i} className="truncate max-w-[200px]">
                      {String(v)}
                    </div>
                  ))}
                </td>
                <td className="p-3">
                  <Select
                    value={col.systemField || 'ignore'}
                    onValueChange={(value) =>
                      handleFieldChange(col.excelColumn, value === 'ignore' ? null : value)
                    }
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Ignorar columna" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ignore">Ignorar</SelectItem>
                      {systemFields.map(field => (
                        <SelectItem key={field.value} value={field.value}>
                          {field.label} {field.required && '*'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!validation.valid && (
        <div className="bg-red-900/20 border border-red-700 rounded-lg p-4">
          <h4 className="font-semibold mb-2 text-red-400">Errores de Mapeo:</h4>
          <ul className="list-disc list-inside space-y-1 text-sm text-red-300">
            {validation.errors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-3">
        <Button variant="outline" onClick={onCancel} className="flex-1">
          Cancelar
        </Button>
        <Button
          onClick={() => onConfirm(currentMapping)}
          disabled={!validation.valid}
          className="flex-1"
        >
          Importar {mapping.totalRows} Recursos
        </Button>
      </div>
    </div>
  );
}
