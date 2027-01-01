"use client";

/**
 * Paso «Tipo» del flujo guiado Sanitario.
 * Selección de clase RIDAA (1 a 4), sistema de abastecimiento y régimen hospitalario.
 */

import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  PLANTILLAS_SANITARIO,
  type PlantillaSanitario,
} from "@/lib/sanitario/flujo";
import type { ClaseRIDAA } from "@/lib/sanitario/ridaa";

interface Props {
  plantillaId: string | null;
  claseRIDAA: ClaseRIDAA | null;
  abastecimiento: "MATRIZ" | "MECANICO" | "";
  hospitalario: boolean;
  onSeleccionarPlantilla: (
    plantillaId: string,
    config: PlantillaSanitario,
  ) => void;
  onConfigManual: (config: {
    claseRIDAA: ClaseRIDAA;
    abastecimiento: "MATRIZ" | "MECANICO";
    hospitalario: boolean;
  }) => void;
}

export default function PasoTipoSanitario({
  plantillaId,
  claseRIDAA,
  abastecimiento,
  hospitalario,
  onSeleccionarPlantilla,
  onConfigManual,
}: Props) {
  return (
    <div className="grid gap-6">
      {/* Plantillas típicas de instalación sanitaria */}
      <div>
        <p className="font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-primary)] mb-4">
          1. Plantillas de proyecto según RIDAA
        </p>
        <div className="grid gap-4 @md:grid-cols-2">
          {PLANTILLAS_SANITARIO.map((p) => {
            const activa = plantillaId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSeleccionarPlantilla(p.id, p)}
                className={`flex flex-col text-left p-4 border transition-colors ${
                  activa
                    ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_6%,transparent)] ring-1 ring-[var(--primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-caption font-bold text-[var(--text-primary)]">
                    {p.nombre}
                  </span>
                  {activa && <B2BBadge tono="ok">Seleccionada</B2BBadge>}
                </div>
                <p className="text-caption text-[var(--text-secondary)] leading-relaxed">
                  {p.descripcion}
                </p>
                <div className="mt-4 pt-2 border-t border-[var(--border-subtle)] flex items-center gap-4 text-caption font-mono text-[var(--text-muted)]">
                  <span>Clase {p.claseRIDAA}</span>
                  <span>·</span>
                  <span>{p.abastecimiento === "MATRIZ" ? "Red Matriz" : "Mecánico"}</span>
                  <span>·</span>
                  <span>{p.dotacionDefecto} L/hab/día</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Configuración manual */}
      <B2BPanel relleno="normal" className="grid gap-4">
        <p className="font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-primary)]">
          2. Parámetros del sistema
        </p>

        <div className="grid gap-4 @md:grid-cols-3">
          {/* Clase RIDAA */}
          <div>
            <label
              htmlFor="clase-ridaa-select"
              className="block font-mono text-caption font-bold uppercase text-[var(--text-muted)] mb-2"
            >
              Clase RIDAA
            </label>
            <select
              id="clase-ridaa-select"
              value={claseRIDAA ?? ""}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (val === 1 || val === 2 || val === 3) {
                  onConfigManual({
                    claseRIDAA: val,
                    abastecimiento: abastecimiento || "MATRIZ",
                    hospitalario,
                  });
                }
              }}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] p-2 font-mono text-caption text-[var(--text-primary)]"
            >
              <option value="">Selecciona clase...</option>
              <option value="1">Clase 1 (Vivienda individual)</option>
              <option value="2">Clase 2 (Edificio habitacional)</option>
              <option value="3">Clase 3 (Comercial / Servicios)</option>
            </select>
          </div>

          {/* Abastecimiento */}
          <div>
            <label
              htmlFor="abastecimiento-select"
              className="block font-mono text-caption font-bold uppercase text-[var(--text-muted)] mb-2"
            >
              Abastecimiento
            </label>
            <select
              id="abastecimiento-select"
              value={abastecimiento}
              onChange={(e) =>
                onConfigManual({
                  claseRIDAA: claseRIDAA ?? 1,
                  abastecimiento: e.target.value as "MATRIZ" | "MECANICO",
                  hospitalario,
                })
              }
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] p-2 font-mono text-caption text-[var(--text-primary)]"
            >
              <option value="">Selecciona tipo...</option>
              <option value="MATRIZ">Directo desde Matriz</option>
              <option value="MECANICO">Elevación Mecánica (Bombas)</option>
            </select>
          </div>

          {/* Hospitalario */}
          <div>
            <label
              htmlFor="hospitalario-select"
              className="block font-mono text-caption font-bold uppercase text-[var(--text-muted)] mb-2"
            >
              Régimen Hospitalario
            </label>
            <select
              id="hospitalario-select"
              value={hospitalario ? "si" : "no"}
              onChange={(e) =>
                onConfigManual({
                  claseRIDAA: claseRIDAA ?? 1,
                  abastecimiento: abastecimiento || "MATRIZ",
                  hospitalario: e.target.value === "si",
                })
              }
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] p-2 font-mono text-caption text-[var(--text-primary)]"
            >
              <option value="no">No hospitalario</option>
              <option value="si">Hospitalario / Clínico (RIDAA Art. 47)</option>
            </select>
          </div>
        </div>
      </B2BPanel>
    </div>
  );
}
