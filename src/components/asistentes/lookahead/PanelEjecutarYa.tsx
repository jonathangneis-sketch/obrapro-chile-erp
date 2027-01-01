import { CircleCheck } from "lucide-react";
import type { ActividadEvaluada } from "@/lib/domain/asistentes/lookahead/tipos";
import { fechaOVacio } from "./formato";
import { tituloBloqueClase } from "./estilos";

/** «Lo que ya puedes ejecutar»: actividades listas de la primera semana. */
export function PanelEjecutarYa({ actividades }: { actividades: ActividadEvaluada[] }) {
  return (
    <section aria-labelledby="lh-ejecutar" className="border border-[var(--text-primary)] bg-[var(--bg-surface)] p-4">
      <h2 id="lh-ejecutar" className={tituloBloqueClase}>
        Lo que ya puedes ejecutar
      </h2>
      {actividades.length === 0 ? (
        <p className="mt-4 text-caption leading-relaxed text-[var(--text-secondary)]">
          Ninguna actividad de la primera semana está libre de restricciones registradas.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
          {actividades.map((a) => (
            <li key={a.id} className="flex min-w-0 items-start gap-2 py-2">
              <CircleCheck size={15} className="mt-2 shrink-0 text-[var(--text-primary)]" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="break-words text-caption font-semibold text-[var(--text-primary)]">
                  {a.codigo ? <span className="font-mono text-caption text-[var(--text-muted)]">{a.codigo} · </span> : null}
                  {a.nombre}
                </p>
                <p className="font-mono text-caption uppercase tracking-wider text-[var(--text-muted)]">
                  {fechaOVacio(a.inicio)} a {fechaOVacio(a.fin)}
                  {a.responsable ? ` · ${a.responsable}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
