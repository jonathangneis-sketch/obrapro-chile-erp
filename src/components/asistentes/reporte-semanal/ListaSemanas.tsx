"use client";

import { B2BBadge } from "@/components/b2b";
import { etiquetaSemana, pct, spi } from "@/lib/domain/asistentes/reporteSemanal";
import type { ResumenListaReporte } from "@/lib/services/asistentes/reporteSemanalService";
import { ETIQUETA_ESTADO } from "./ui";

/**
 * Lista de reportes por semana (más reciente primero). Cada fila es un botón de
 * 44 px o más; la seleccionada lleva `aria-current` y la barra de tinta a la
 * izquierda (el naranja se reserva para el ítem activo del menú).
 */
export function ListaSemanas({
  reportes,
  seleccionada,
  onElegir,
}: {
  reportes: ResumenListaReporte[];
  seleccionada: string | null;
  onElegir: (clave: string) => void;
}) {
  return (
    <ul className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)] bg-[var(--bg-surface)]" aria-label="Reportes por semana">
      {reportes.map((r) => {
        const activa = r.clave === seleccionada;
        return (
          <li key={r.clave}>
            <button
              type="button"
              onClick={() => onElegir(r.clave)}
              aria-current={activa ? "true" : undefined}
              className={`flex min-h-14 w-full flex-col gap-1.5 border-l-[3px] px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-elevated)] ${
                activa ? "border-[var(--text-primary)] bg-[var(--bg-elevated)]" : "border-transparent"
              }`}
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[12px] font-bold uppercase tracking-wide text-[var(--text-primary)]">{etiquetaSemana(r.semana)}</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {r.nuevoSinRevisar ? <B2BBadge tono="alerta">Nuevo</B2BBadge> : null}
                  <B2BBadge tono="neutro">{ETIQUETA_ESTADO[r.estado]}</B2BBadge>
                </span>
              </span>
              <span className="font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-secondary)]">
                Real {pct(r.indicadores.realAcumulado)} · SPI {spi(r.indicadores.spiAcumulado)} · PPC {r.ppc === null ? "—" : `${r.ppc} %`}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
