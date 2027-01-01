import { CircleCheck, CircleHelp } from "lucide-react";
import type { CoberturaFuente } from "@/lib/domain/asistentes/lookahead/tipos";
import { ETIQUETA_FUENTE } from "@/lib/export/lookaheadExcel";
import { tituloBloqueClase } from "./estilos";
import { num } from "./util";

/**
 * Qué fuentes se cruzaron con el cronograma. Una fuente sin datos NO significa
 * "sin restricciones": significa que no se pudo verificar. Se dice así.
 */
export function CoberturaFuentes({ cobertura }: { cobertura: CoberturaFuente[] }) {
  const sinDatos = cobertura.filter((c) => !c.conDatos).length;
  return (
    <section aria-labelledby="lh-cobertura" className="border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <h2 id="lh-cobertura" className={tituloBloqueClase}>
        Datos cruzados con el cronograma
      </h2>
      <ul className="mt-4 grid grid-cols-1 gap-2 @2xl:grid-cols-2">
        {cobertura.map((c) => {
          const Icono = c.conDatos ? CircleCheck : CircleHelp;
          return (
            <li key={c.fuente} className="flex min-w-0 items-start gap-2 text-caption leading-snug">
              <Icono size={15} className="mt-2 shrink-0 text-[var(--text-secondary)]" aria-hidden />
              <span className="min-w-0">
                <span className={`text-[var(--text-primary)] ${c.conDatos ? "font-semibold" : "font-medium"}`}>{ETIQUETA_FUENTE[c.fuente]}</span>
                <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
                  {" "}
                  · {c.conDatos ? `${num(c.registros)} registro(s)` : "sin datos"}
                </span>
                <span className="block text-caption text-[var(--text-secondary)]">{c.detalle}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {sinDatos > 0 ? (
        <p className="mt-4 border-t border-[var(--border-subtle)] pt-4 text-caption leading-relaxed text-[var(--text-secondary)]">
          {sinDatos === 1 ? "Una fuente no tiene datos" : `${sinDatos} fuentes no tienen datos`}: las actividades marcadas como «Lista» solo significan que no hay restricciones registradas en ObraPro para esas fuentes, no que estén verificadas en terreno.
        </p>
      ) : null}
    </section>
  );
}
