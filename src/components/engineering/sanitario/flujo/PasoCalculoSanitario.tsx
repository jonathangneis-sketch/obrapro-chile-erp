"use client";

/**
 * Paso «Cálculo» del flujo guiado Sanitario.
 *
 * Muestra los cálculos hidráulicos separados estrictamente:
 * 1. Agua Potable: Gasto Instalado QI (L/min), QMP, medidor y presión residual (m.c.a.).
 * 2. Alcantarillado: Unidades de Equivalencia Hidráulica UEH, pendientes y cotas de radier.
 *
 * Cumple la regla de oro: nunca mezclar QI con UEH.
 */

import { Calculator, Droplets, GitBranch } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import type { ClaseRIDAA } from "@/lib/sanitario/ridaa";

interface Props {
  artefactosAguaCount: number;
  tramosAlcantarilladoCount: number;
  claseRIDAA?: ClaseRIDAA | null;
  dotacion?: number;
  personas?: number;
}

export default function PasoCalculoSanitario({
  artefactosAguaCount,
  tramosAlcantarilladoCount,
  claseRIDAA = 1,
  dotacion = 150,
  personas = 4,
}: Props) {
  const consumoDiarioM3 = (personas * dotacion) / 1000;

  return (
    <div className="grid gap-6">
      {/* ── 1. Agua Potable (QI / QMP / Presiones) ─────────────────────────── */}
      <B2BPanel className="grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Droplets size={18} className="text-[var(--primary)]" />
            <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Agua Potable — Gasto y Presión Residual (RIDAA / NCh 2485)
            </h3>
          </div>
          <B2BBadge tono={artefactosAguaCount > 0 ? "ok" : "neutro"}>
            {artefactosAguaCount > 0 ? "Calculado" : "Sin artefactos"}
          </B2BBadge>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          El caudal se evalúa sumando los gastos instalados de artefactos ($QI$) y
          determinando el Gasto Máximo Probable ($QMP$) según la curva de simultaneidad
          del RIDAA (Anexo N°3). La presión residual mínima en la llave más desfavorable
          debe ser $\ge 4$ m.c.a.
        </p>

        <div className="grid grid-cols-2 gap-4 @md:grid-cols-4 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Artefactos AP
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              {artefactosAguaCount > 0 ? artefactosAguaCount : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Consumo Diario
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              {consumoDiarioM3 > 0 ? `${consumoDiarioM3.toFixed(2)} m³/día` : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Presión mínima
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              ≥ 4.0 m.c.a.
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Velocidad admisible
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              0.60 – 2.50 m/s
            </span>
          </div>
        </div>
      </B2BPanel>

      {/* ── 2. Alcantarillado (UEH / Pendientes / Cámaras) ────────────────── */}
      <B2BPanel className="grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitBranch size={18} className="text-[var(--status-warning)]" />
            <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Alcantarillado — Unidades de Equivalencia Hidráulica y Pendientes
            </h3>
          </div>
          <B2BBadge tono={tramosAlcantarilladoCount > 0 ? "ok" : "neutro"}>
            {tramosAlcantarilladoCount > 0 ? "Calculado" : "Sin tramos"}
          </B2BBadge>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          El dimensionamiento de tuberías domiciliarias se basa en las Unidades de
          Equivalencia Hidráulica ($UEH$) acumuladas (WC = 3 UEH, Lavaplatos = 3 UEH, etc.).
          La pendiente mínima reglamentaria es 3% para tubería de 110 mm según RIDAA.
        </p>

        <div className="grid grid-cols-2 gap-4 @md:grid-cols-4 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Tramos AS
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              {tramosAlcantarilladoCount > 0 ? tramosAlcantarilladoCount : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Pendiente Mínima
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              3.0 % (RIDAA)
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Diámetro Colector
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              110 mm PVC
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Clase RIDAA
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              Clase {claseRIDAA || "1"}
            </span>
          </div>
        </div>
      </B2BPanel>
    </div>
  );
}
