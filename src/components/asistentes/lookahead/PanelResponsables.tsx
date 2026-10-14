import type { LiberaPorResponsable, PendienteDeObra } from "@/lib/domain/asistentes/lookahead/tipos";
import { ETIQUETA_FUENTE } from "@/lib/export/lookaheadExcel";
import { fechaOVacio } from "./formato";
import { tituloBloqueClase } from "./estilos";
import { num } from "./util";

/** Quién libera qué + pendientes de la obra que no están ligados a una actividad. */
export function PanelResponsables({ libera, pendientes }: { libera: LiberaPorResponsable[]; pendientes: PendienteDeObra[] }) {
  return (
    <section aria-labelledby="lh-resp" className="border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <h2 id="lh-resp" className={tituloBloqueClase}>
        Quién libera qué
      </h2>
      {libera.length === 0 ? (
        <p className="mt-3 text-[13px] text-[var(--text-secondary)]">No hay restricciones abiertas en la ventana.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
          {libera.map((l, i) => (
            <li key={`${l.responsable ?? "sin"}-${i}`} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
              <span className={`min-w-0 break-words text-[13px] text-[var(--text-primary)] ${l.responsable ? "font-semibold" : "font-medium italic"}`}>
                {l.responsable ?? "Responsable no registrado"}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                {num(l.restricciones)} restricción(es) · {l.proximaFecha ? `desde ${fechaOVacio(l.proximaFecha)}` : "sin fecha comprometida"}
                {l.enRiesgo > 0 ? ` · ${num(l.enRiesgo)} en riesgo` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}

      {pendientes.length > 0 ? (
        <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
          <h3 className={tituloBloqueClase}>Pendientes de la obra sin actividad asignada</h3>
          <ul className="mt-2 divide-y divide-[var(--border-subtle)]">
            {pendientes.map((p, i) => (
              <li key={i} className="py-2 text-[13px] leading-snug">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">{ETIQUETA_FUENTE[p.fuente]} · </span>
                <span className="text-[var(--text-primary)]">{p.descripcion}</span>
                {p.detalle ? <span className="text-[var(--text-secondary)]"> — {p.detalle}</span> : null}
                <span className="block text-xs text-[var(--text-secondary)]">
                  {p.responsable ?? "Responsable no registrado"} · {fechaOVacio(p.fecha)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
