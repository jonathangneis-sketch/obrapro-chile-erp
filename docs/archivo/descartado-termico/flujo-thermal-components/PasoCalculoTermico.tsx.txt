"use client";

/**
 * Paso «Cálculo» del flujo guiado Térmico.
 * Muestra el cálculo de transmitancia U, resistencia térmica R100,
 * verificación de vidriado y riesgo de condensación.
 */

import { Calculator, ShieldCheck, Thermometer } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import type { ZonaTermicaLetra } from "@/lib/domain/thermal/types";

interface Props {
  elementosCount: number;
  zonaTermica: ZonaTermicaLetra | "";
  isPDA: boolean;
}

export default function PasoCalculoTermico({
  elementosCount,
  zonaTermica,
  isPDA,
}: Props) {
  return (
    <div className="grid gap-6">
      <B2BPanel className="grid gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Thermometer size={18} className="text-[var(--primary)]" />
            <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Transmitancia Térmica U y Resistencia Total (NCh 853)
            </h3>
          </div>
          <B2BBadge tono={elementosCount > 0 ? "ok" : "neutro"}>
            {elementosCount > 0 ? "Calculado" : "Sin elementos"}
          </B2BBadge>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          El cálculo determina el valor $U$ ponderado (W/m²K) para cada elemento
          homogéneo o heterogéneo, comparándolo con los límites de la OGUC Art. 4.1.10
          y planes de descontaminación (PDA).
        </p>

        <div className="grid grid-cols-2 gap-4 @md:grid-cols-4 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Elementos Envolvente
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              {elementosCount > 0 ? elementosCount : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Zona Térmica
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              {zonaTermica ? `Zona ${zonaTermica}` : "—"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Régimen PDA
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              {isPDA ? "Exigencia PDA" : "OGUC Estándar"}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] uppercase text-[var(--text-muted)]">
              Método
            </span>
            <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
              NCh 853 / Glaser
            </span>
          </div>
        </div>
      </B2BPanel>
    </div>
  );
}
