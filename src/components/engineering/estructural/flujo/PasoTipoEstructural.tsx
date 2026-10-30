"use client";

/** Paso «Tipo» del flujo estructural: plantilla, sistema y categoría de ocupación. */

import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  CATEGORIAS_OCUPACION,
  PLANTILLAS_ESTRUCTURALES,
  SISTEMAS_ESTRUCTURALES,
  type CategoriaOcupacion,
  type PlantillaEstructural,
} from "@/lib/estructural/flujo";
import type { SistemaEstructural } from "@/lib/engines/motor-nch433-2026";

interface Props {
  plantillaId: string | null;
  sistema: SistemaEstructural | "";
  categoria: CategoriaOcupacion | "";
  onSeleccionarPlantilla: (plantilla: PlantillaEstructural) => void;
  onCambiar: (
    cambios: Partial<{
      sistema: SistemaEstructural | "";
      categoria: CategoriaOcupacion | "";
    }>,
  ) => void;
}

export default function PasoTipoEstructural({
  plantillaId,
  sistema,
  categoria,
  onSeleccionarPlantilla,
  onCambiar,
}: Props) {
  return (
    <div className="grid gap-6">
      <div>
        <p className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
          1. Tipo de estructura
        </p>
        <div className="grid gap-3 @md:grid-cols-2">
          {PLANTILLAS_ESTRUCTURALES.map((p) => {
            const activa = plantillaId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSeleccionarPlantilla(p)}
                className={`flex flex-col border p-4 text-left transition-colors ${
                  activa
                    ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_6%,transparent)] ring-1 ring-[var(--primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)]"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                    {p.nombre}
                  </span>
                  {activa && <B2BBadge tono="ok">Seleccionada</B2BBadge>}
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {p.descripcion}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <B2BPanel relleno="normal" className="grid gap-4">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
          2. Sistema y categoría
        </p>
        <div className="grid gap-4 @md:grid-cols-2">
          <B2BField id="est-sistema" label="Sistema estructural" required>
            <B2BSelect
              value={sistema}
              onChange={(e) =>
                onCambiar({ sistema: e.target.value as SistemaEstructural | "" })
              }
            >
              <option value="">Selecciona el sistema…</option>
              {SISTEMAS_ESTRUCTURALES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
          <B2BField
            id="est-categoria"
            label="Categoría de ocupación"
            help="Tabla 6.1 NCh 433: las categorías III y IV usan I = 1,2."
            required
          >
            <B2BSelect
              value={categoria}
              onChange={(e) =>
                onCambiar({ categoria: e.target.value as CategoriaOcupacion | "" })
              }
            >
              <option value="">Selecciona la categoría…</option>
              {CATEGORIAS_OCUPACION.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
        </div>
      </B2BPanel>
    </div>
  );
}
