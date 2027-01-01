"use client";

import { B2BPanel } from "@/components/b2b";
import {
  nombreMes,
  porcentajeUsado,
  textoDisponible,
  textoUsoMes,
} from "./cuota";
import type { EstadoCuotaUI } from "./useCuotaAsistentes";

/**
 * Uso mensual de IA de la organización. Barra de tinta sobre riel gris: sin
 * color de estado salvo cuando la cuota se agotó de verdad.
 */
export function PanelCuota({ estado }: { estado: EstadoCuotaUI }) {
  return (
    <B2BPanel relleno="normal" aria-live="polite">
      <p className="font-mono text-caption font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
        Uso de IA del mes
      </p>

      {estado.estado === "cargando" && (
        <p className="mt-2 text-caption text-[var(--text-muted)]">Leyendo uso del mes…</p>
      )}

      {estado.estado === "error" && (
        <p className="mt-2 text-caption text-[var(--text-secondary)]">
          No se pudo leer el uso del mes. Los asistentes siguen disponibles; el servidor
          aplica la cuota al generar.
        </p>
      )}

      {estado.estado === "listo" && (() => {
        const c = estado.cuota;
        const pct = porcentajeUsado(c);
        const agotada = c.restante === 0;
        const mes = nombreMes(c.mes);
        return (
          <div className="mt-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
              <p className="font-mono text-cuerpo font-bold text-[var(--text-primary)]">
                {textoUsoMes(c)}
              </p>
              <p
                className="text-caption"
                style={{
                  color: agotada ? "var(--status-error)" : "var(--text-secondary)",
                }}
              >
                {textoDisponible(c)}
              </p>
            </div>
            {pct !== null && (
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-label="Consultas de IA usadas este mes"
                className="mt-4 h-1.5 w-full bg-[var(--border-subtle)]"
              >
                <div
                  className="h-full"
                  style={{
                    width: `${pct}%`,
                    background: agotada ? "var(--status-error)" : "var(--text-primary)",
                  }}
                />
              </div>
            )}
            {mes && (
              <p className="mt-2 text-caption text-[var(--text-muted)]">
                Mes calendario: {mes}. Cada generación cuenta una consulta; la cuota es de toda la
                organización.
              </p>
            )}
          </div>
        );
      })()}
    </B2BPanel>
  );
}
