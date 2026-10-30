"use client";

/** Paso «Revisión»: advertencias del motor y lo que queda a cargo del profesional. */

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import type { ResultadoNCh433 } from "@/lib/engines/motor-nch433-2026";
import { VERIFICACIONES_ESTRUCTURAL } from "@/lib/estructural/flujo";

interface Props {
  resultado: ResultadoNCh433 | null;
  revisado: boolean;
  onRevisado: () => void;
}

export default function PasoRevisionEstructural({
  resultado,
  revisado,
  onRevisado,
}: Props) {
  const advertencias = resultado?.advertencias ?? [];
  return (
    <div className="grid gap-6">
      <B2BPanel relleno="normal" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Advertencias del análisis sísmico
          </p>
          {resultado && (
            <B2BBadge tono={advertencias.length === 0 ? "ok" : "alerta"}>
              {advertencias.length === 0
                ? "Sin advertencias"
                : `${advertencias.length} advertencia(s)`}
            </B2BBadge>
          )}
        </div>
        {!resultado ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Todavía no hay un análisis sísmico calculado. Vuelve al paso
            «Análisis sísmico».
          </p>
        ) : advertencias.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            El motor no emitió advertencias para estos datos. Eso no equivale a
            cumplimiento: ver los puntos a cargo del profesional.
          </p>
        ) : (
          <div className="grid gap-2">
            {advertencias.map((a, i) => (
              <div
                key={i}
                className="flex items-start gap-2 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs text-[var(--text-secondary)]"
              >
                <AlertTriangle
                  size={14}
                  aria-hidden
                  className="mt-0.5 shrink-0 text-[var(--status-warning)]"
                />
                <span>{a}</span>
              </div>
            ))}
          </div>
        )}
        {resultado && advertencias.length > 0 && (
          <div>
            {revisado ? (
              <B2BBadge tono="ok">Advertencias revisadas</B2BBadge>
            ) : (
              <B2BButton icon={CheckCircle2} onClick={onRevisado}>
                Marcar advertencias como revisadas
              </B2BButton>
            )}
          </div>
        )}
      </B2BPanel>

      <B2BPanel relleno="normal" className="grid gap-3">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
          A cargo del profesional (verificar)
        </p>
        <ul className="grid gap-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          {VERIFICACIONES_ESTRUCTURAL.map((v) => (
            <li key={v} className="flex gap-2">
              <span aria-hidden className="text-[var(--text-muted)]">
                ·
              </span>
              <span>{v}</span>
            </li>
          ))}
        </ul>
      </B2BPanel>
    </div>
  );
}
