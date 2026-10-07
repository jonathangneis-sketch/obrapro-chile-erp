"use client";

import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImportMapping, ResourceType } from "@/types/import";
import { validateMapping } from "@/lib/import/parser";

// NOTA (03-07-2026): estas claves deben mapear 1:1 a los campos reales de
// `Resource` (src/types/apu.ts) que es lo único que persiste el importador
// (src/lib/import/importer.ts) en organizaciones/{orgId}/recursos. Antes había
// campos aquí (especialidad, costo_carga_social, tipo, costo_mantencion) que
// el usuario podía "mapear" pero que NUNCA se guardaban en ningún lado — se
// perdían en silencio. Se sacaron para no prometer algo que el sistema no
// cumple. La etiqueta visible cambia por tipo (p.ej. "Costo por Hora" para
// mano de obra), pero la clave interna (`precio_base`) es la misma para
// que el importador tenga una sola rama de mapeo.
const SYSTEM_FIELDS: Record<
  ResourceType,
  { value: string; label: string; required: boolean }[]
> = {
  material: [
    { value: "codigo", label: "Código", required: true },
    { value: "descripcion", label: "Descripción", required: true },
    { value: "unidad", label: "Unidad", required: true },
    { value: "precio_base", label: "Precio Unitario", required: true },
    { value: "categoria", label: "Categoría", required: false },
    { value: "proveedor", label: "Proveedor", required: false },
  ],
  mano_obra: [
    { value: "codigo", label: "Código", required: true },
    { value: "descripcion", label: "Descripción", required: true },
    { value: "unidad", label: "Unidad", required: true },
    { value: "precio_base", label: "Costo por Hora/Jornada", required: true },
    { value: "proveedor", label: "Especialidad / Cuadrilla", required: false },
  ],
  equipo: [
    { value: "codigo", label: "Código", required: true },
    { value: "descripcion", label: "Descripción", required: true },
    { value: "unidad", label: "Unidad", required: true },
    { value: "precio_base", label: "Costo por Hora/Día", required: true },
    { value: "proveedor", label: "Proveedor / Arrendador", required: false },
  ],
  servicio: [
    { value: "codigo", label: "Código", required: true },
    { value: "descripcion", label: "Descripción", required: true },
    { value: "unidad", label: "Unidad", required: true },
    { value: "precio_base", label: "Precio Unitario", required: true },
    {
      value: "proveedor",
      label: "Proveedor / Subcontratista",
      required: false,
    },
  ],
};

interface MappingStepProps {
  mapping: ImportMapping;
  resourceType: ResourceType;
  onConfirm: (mapping: ImportMapping) => void;
  onCancel: () => void;
}

export function MappingStep({
  mapping,
  resourceType,
  onConfirm,
  onCancel,
}: MappingStepProps) {
  const [currentMapping, setCurrentMapping] = useState<ImportMapping>(mapping);
  const systemFields = SYSTEM_FIELDS[resourceType];
  const validation = validateMapping(currentMapping, resourceType);

  const handleFieldChange = (
    excelColumn: string,
    systemField: string | null,
  ) => {
    setCurrentMapping((prev) => ({
      ...prev,
      columns: prev.columns.map((col) =>
        col.excelColumn === excelColumn ? { ...col, systemField } : col,
      ),
    }));
  };

  return (
    <div className="space-y-5">
      <div
        className="rounded-xl p-4 flex flex-wrap items-center justify-between gap-2"
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <div>
          <p
            className="text-sm font-medium"
            style={{ color: "var(--text-primary)" }}
          >
            {mapping.fileName}
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
            {mapping.totalRows} filas detectadas
          </p>
        </div>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          * Campo obligatorio
        </p>
      </div>

      <div
        className="rounded-xl overflow-hidden"
        style={{ border: "1px solid var(--border-default)" }}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead
              style={{
                background: "var(--bg-elevated)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <tr>
                <th
                  className="text-left p-3 font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Columna Excel
                </th>
                <th
                  className="text-left p-3 font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Vista Previa
                </th>
                <th
                  className="text-left p-3 font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Mapear a Campo
                </th>
              </tr>
            </thead>
            <tbody>
              {currentMapping.columns.map((col) => (
                <tr
                  key={col.excelColumn}
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <td
                    className="p-3"
                    style={{
                      fontFamily: "JetBrains Mono, monospace",
                      color: "var(--text-primary)",
                      fontSize: 12.5,
                    }}
                  >
                    {col.excelColumn}
                  </td>
                  <td
                    className="p-3 text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {col.sampleValues.slice(0, 2).map((v, i) => (
                      <div key={i} className="truncate max-w-[200px]">
                        {String(v)}
                      </div>
                    ))}
                  </td>
                  <td className="p-3">
                    <Select
                      value={col.systemField || "ignore"}
                      onValueChange={(value) =>
                        handleFieldChange(
                          col.excelColumn,
                          value === "ignore" ? null : value,
                        )
                      }
                    >
                      <SelectTrigger className="w-[220px]">
                        <SelectValue placeholder="Ignorar columna" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ignore">Ignorar</SelectItem>
                        {systemFields.map((field) => (
                          <SelectItem key={field.value} value={field.value}>
                            {field.label} {field.required && "*"}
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
      </div>

      {!validation.valid && (
        <div
          className="rounded-xl p-4 flex gap-2.5"
          style={{
            background: "rgba(239,68,68,0.06)",
            border: "1px solid rgba(239,68,68,0.2)",
          }}
        >
          <AlertCircle
            size={16}
            style={{ color: "#dc2626", flexShrink: 0, marginTop: 2 }}
          />
          <div>
            <h4
              className="font-semibold mb-1.5 text-sm"
              style={{ color: "#dc2626" }}
            >
              Errores de mapeo
            </h4>
            <ul
              className="space-y-1 text-sm"
              style={{ color: "var(--text-secondary)" }}
            >
              {validation.errors.map((error, i) => (
                <li key={i}>· {error}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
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
