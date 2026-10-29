"use client";

/**
 * Paso «Tipo» del flujo guiado Térmico.
 * Selección de uso, PDA y zonificación térmica NCh 1079 / OGUC Art. 4.1.10.
 */

import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  PLANTILLAS_TERMICO,
  type PlantillaTermico,
} from "@/lib/termico/flujo";
import type { ZonaTermicaLetra } from "@/lib/domain/thermal/types";

interface Props {
  plantillaId: string | null;
  zonaTermica: ZonaTermicaLetra | "";
  isPDA: boolean;
  uso: string;
  onSeleccionarPlantilla: (
    plantillaId: string,
    config: PlantillaTermico,
  ) => void;
  onConfigManual: (config: {
    zonaTermica: ZonaTermicaLetra;
    isPDA: boolean;
    uso: string;
  }) => void;
}

export default function PasoTipoTermico({
  plantillaId,
  zonaTermica,
  isPDA,
  uso,
  onSeleccionarPlantilla,
  onConfigManual,
}: Props) {
  return (
    <div className="grid gap-6">
      {/* Plantillas climáticas de Chile */}
      <div>
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">
          1. Plantillas climáticas según NCh 1079 / OGUC
        </p>
        <div className="grid gap-3 @md:grid-cols-2">
          {PLANTILLAS_TERMICO.map((p) => {
            const activa = plantillaId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSeleccionarPlantilla(p.id, p)}
                className={`flex flex-col text-left p-4 border transition-all ${
                  activa
                    ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_6%,transparent)] ring-1 ring-[var(--primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                    {p.nombre}
                  </span>
                  {activa && <B2BBadge tono="ok">Seleccionada</B2BBadge>}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {p.descripcion}
                </p>
                <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] flex items-center gap-3 text-[10px] font-mono text-[var(--text-muted)]">
                  <span>Zona {p.zonaTermica}</span>
                  <span>·</span>
                  <span>{p.isPDA ? "Exigencia PDA" : "OGUC Estándar"}</span>
                  <span>·</span>
                  <span>{p.uso}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Configuración manual */}
      <B2BPanel className="grid gap-4 p-4">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
          2. Parámetros normativos
        </p>

        <div className="grid gap-4 @md:grid-cols-3">
          {/* Zona Térmica */}
          <div>
            <label
              htmlFor="zona-termica-select"
              className="block font-mono text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1"
            >
              Zona Térmica (NCh 1079)
            </label>
            <select
              id="zona-termica-select"
              value={zonaTermica}
              onChange={(e) =>
                onConfigManual({
                  zonaTermica: e.target.value as ZonaTermicaLetra,
                  isPDA,
                  uso: uso || "Habitacional",
                })
              }
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] p-2 font-mono text-xs text-[var(--text-primary)]"
            >
              <option value="">Selecciona zona...</option>
              <option value="1">Zona 1 (Norte Litoral)</option>
              <option value="2">Zona 2 (Norte Desértico)</option>
              <option value="3">Zona 3 (Central Litoral)</option>
              <option value="4">Zona 4 (Central Interior)</option>
              <option value="5">Zona 5 (Sur)</option>
              <option value="6">Zona 6 (Sur Extremo / Andino)</option>
              <option value="7">Zona 7 (Magallanes)</option>
            </select>
          </div>

          {/* Exigencia PDA */}
          <div>
            <label
              htmlFor="pda-select"
              className="block font-mono text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1"
            >
              Plan Descontaminación (PDA)
            </label>
            <select
              id="pda-select"
              value={isPDA ? "si" : "no"}
              onChange={(e) =>
                onConfigManual({
                  zonaTermica: zonaTermica || "3",
                  isPDA: e.target.value === "si",
                  uso: uso || "Habitacional",
                })
              }
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] p-2 font-mono text-xs text-[var(--text-primary)]"
            >
              <option value="no">Sin exigencia PDA (OGUC Art. 4.1.10)</option>
              <option value="si">Con PDA (Planes regionales vigentes)</option>
            </select>
          </div>

          {/* Destino / Uso */}
          <div>
            <label
              htmlFor="uso-select"
              className="block font-mono text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1"
            >
              Uso / Destino de edificación
            </label>
            <select
              id="uso-select"
              value={uso || "Habitacional"}
              onChange={(e) =>
                onConfigManual({
                  zonaTermica: zonaTermica || "3",
                  isPDA,
                  uso: e.target.value,
                })
              }
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] p-2 font-mono text-xs text-[var(--text-primary)]"
            >
              <option value="Habitacional">Habitacional (Vivienda)</option>
              <option value="Comercial">Comercial / Oficinas</option>
              <option value="Educacional">Educacional / Salud</option>
              <option value="Equipamiento">Equipamiento Mayor</option>
            </select>
          </div>
        </div>
      </B2BPanel>
    </div>
  );
}
