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

import { Droplets, GitBranch } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import CuadroTramosAguaPanel from "@/components/engineering/sanitario/CuadroTramosAguaPanel";
import { formatNumeroDecimal } from "@/lib/formato/moneda";
import type { ClaseRIDAA } from "@/lib/sanitario/ridaa";

interface Props {
  projectId: string;
  artefactosAguaCount: number;
  tramosAlcantarilladoCount: number;
  claseRIDAA?: ClaseRIDAA | null;
  dotacion?: number;
  personas?: number;
}

export default function PasoCalculoSanitario({
  projectId,
  artefactosAguaCount,
  tramosAlcantarilladoCount,
  claseRIDAA = null,
  dotacion = 0,
  personas = 0,
}: Props) {
  const consumoDiarioM3 = (personas * dotacion) / 1000;

  return (
    <div className="grid gap-6">
      {/* ── 1. Agua Potable (QI / QMP / Presiones) ─────────────────────────── */}
      <B2BPanel relleno="normal" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Droplets size={18} className="text-[var(--primary)]" />
            <h3 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Agua Potable — Gasto y Presión Residual (RIDAA / NCh 2485)
            </h3>
          </div>
          <B2BBadge tono={artefactosAguaCount > 0 ? "ok" : "neutro"}>
            {artefactosAguaCount > 0 ? "Calculado" : "Sin artefactos"}
          </B2BBadge>
        </div>

        <p className="text-caption text-[var(--text-secondary)]">
          El caudal se evalúa sumando los gastos instalados de artefactos (QI) y
          calculando el Gasto Máximo Probable QMP = 1,7391·QI^0,6891 (RIDAA Art. 52 b.b).
          El gasto de diseño puede diferir del QMP si el proyectista lo justifica y, sobre el
          QMP, solo hasta el gasto instalado aceptado por el prestador (Art. 52 b.d). La presión
          mínima en el artefacto desde la matriz no está fijada en el texto del RIDAA
          (depende de la NCh 2485): queda en «Verificar».
        </p>

        <div className="grid grid-cols-2 gap-4 @md:grid-cols-4 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Artefactos AP
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              {artefactosAguaCount > 0 ? artefactosAguaCount : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Consumo Diario
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              {consumoDiarioM3 > 0
                ? `${formatNumeroDecimal(consumoDiarioM3, 2)} m³/día`
                : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Presión mínima
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              Verificar (NCh 2485)
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Velocidad admisible
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              ≤ 2,5 m/s ext. · ≤ 2,0 m/s int.
            </span>
          </div>
        </div>
      </B2BPanel>

      <CuadroTramosAguaPanel projectId={projectId} />

      {/* ── 2. Alcantarillado (UEH / Pendientes / Cámaras) ────────────────── */}
      <B2BPanel relleno="normal" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <GitBranch size={18} className="text-[var(--status-warning)]" />
            <h3 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Alcantarillado — Unidades de Equivalencia Hidráulica y Pendientes
            </h3>
          </div>
          <B2BBadge tono={tramosAlcantarilladoCount > 0 ? "ok" : "neutro"}>
            {tramosAlcantarilladoCount > 0 ? "Calculado" : "Sin tramos"}
          </B2BBadge>
        </div>

        <p className="text-caption text-[var(--text-secondary)]">
          El dimensionamiento de tuberías domiciliarias se basa en las Unidades de
          Equivalencia Hidráulica (UEH) acumuladas, con la tabla de UEH máximas por diámetro
          y pendiente (1 a 4 %) del RIDAA. Las notas (a) y (b) del Art. 65 están pendientes
          de cotejo con el texto oficial.
        </p>

        <div className="grid grid-cols-2 gap-4 @md:grid-cols-4 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Tramos AS
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              {tramosAlcantarilladoCount > 0 ? tramosAlcantarilladoCount : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Pendiente Mínima
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              Según tabla UEH
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Diámetro Colector
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              Según UEH y pendiente
            </span>
          </div>
          <div>
            <span className="block font-mono text-caption uppercase text-[var(--text-muted)]">
              Clase RIDAA
            </span>
            <span className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
              {claseRIDAA ? `Clase ${claseRIDAA}` : "—"}
            </span>
          </div>
        </div>
      </B2BPanel>
    </div>
  );
}
