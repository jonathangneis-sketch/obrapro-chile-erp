"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import type { SeleccionRestriccion } from "@/lib/domain/asistentes/lookahead/tarjetas";
import type { ActividadEvaluada, ResultadoLookahead } from "@/lib/domain/asistentes/lookahead/tipos";
import { ActividadCard } from "./ActividadCard";
import { ORDEN_ESTADO, tituloBloqueClase } from "./estilos";
import { rangoSemana } from "./formato";

interface Props {
  resultado: ResultadoLookahead;
  proyectoId: string;
  onCrearTarjetas: ((s: SeleccionRestriccion[]) => Promise<unknown>) | null;
  ocupado: boolean;
}

type Pestana = number | "atrasadas";

/**
 * Tablero por semana. Una pestaña por semana de la ventana (con sus conteos
 * en texto) y una para atrasadas y sin fecha. Dentro de cada semana las
 * actividades van de más a menos urgente: bloqueadas, con restricción, listas.
 */
export function TableroSemanas({ resultado: r, proyectoId, onCrearTarjetas, ocupado }: Props) {
  const porId = useMemo(() => new Map(r.actividades.map((a) => [a.id, a])), [r.actividades]);
  const atrasadas = useMemo(() => r.actividades.filter((a) => a.atrasada || a.sinFecha), [r.actividades]);
  const [elegida, setElegida] = useState<Pestana>(1);
  const pestana: Pestana = elegida === "atrasadas" && atrasadas.length === 0 ? 1 : elegida;

  const semana = typeof pestana === "number" ? r.semanas.find((s) => s.indice === pestana) : undefined;
  const lista: ActividadEvaluada[] = useMemo(() => {
    const base =
      pestana === "atrasadas"
        ? atrasadas
        : (semana?.actividades ?? []).map((x) => porId.get(x.id)).filter((a): a is ActividadEvaluada => !!a);
    return [...base].sort((a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] || (a.inicio ?? "").localeCompare(b.inicio ?? ""));
  }, [pestana, semana, atrasadas, porId]);

  return (
    <section aria-labelledby="lh-tablero">
      <h2 id="lh-tablero" className={`${tituloBloqueClase} mb-4`}>
        Tablero por semana
      </h2>

      <div role="tablist" aria-label="Semanas de la ventana" className="mb-4 grid grid-cols-2 gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] p-1 @md:grid-cols-3 @3xl:flex @3xl:flex-wrap">
        {r.semanas.map((s) => {
          const activa = pestana === s.indice;
          const total = s.conteo.lista + s.conteo.con_restriccion + s.conteo.bloqueada;
          return (
            <button
              key={s.indice}
              type="button"
              role="tab"
              id={`lh-tab-${s.indice}`}
              aria-selected={activa}
              aria-controls="lh-panel"
              onClick={() => setElegida(s.indice)}
              className={`min-h-11 min-w-0 px-4 py-2 text-left transition-colors @3xl:flex-1 ${
                activa ? "bg-[var(--ink)] text-[var(--bg-surface)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="block font-mono text-caption font-bold uppercase tracking-widest">Semana {s.indice}</span>
              <span className="block truncate font-mono text-caption opacity-80">{rangoSemana(s.lunes, s.domingo)}</span>
              <span className="block truncate text-caption">
                {total === 0 ? "sin actividades" : `${total} act. · ${s.conteo.bloqueada} bloq. · ${s.conteo.con_restriccion} c/restr.`}
              </span>
            </button>
          );
        })}
        {atrasadas.length > 0 ? (
          <button
            type="button"
            role="tab"
            id="lh-tab-atrasadas"
            aria-selected={pestana === "atrasadas"}
            aria-controls="lh-panel"
            onClick={() => setElegida("atrasadas")}
            className={`min-h-11 min-w-0 px-4 py-2 text-left transition-colors @3xl:flex-1 ${
              pestana === "atrasadas" ? "bg-[var(--ink)] text-[var(--bg-surface)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="block font-mono text-caption font-bold uppercase tracking-widest">Atrasadas y sin fecha</span>
            <span className="block text-caption">{atrasadas.length} actividad(es)</span>
          </button>
        ) : null}
      </div>

      <motion.div
        key={String(pestana)}
        id="lh-panel"
        role="tabpanel"
        aria-labelledby={typeof pestana === "number" ? `lh-tab-${pestana}` : "lh-tab-atrasadas"}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.175 }}
      >
        {pestana === "atrasadas" ? (
          <p className="mb-4 text-caption leading-relaxed text-[var(--text-secondary)]">
            Actividades que según el cronograma ya debieron terminar y no están completas, o que no traen fechas y por eso no se pueden ubicar en una semana.
          </p>
        ) : null}
        {lista.length === 0 ? (
          <p className="border border-dashed border-[var(--border-default)] p-6 text-center text-cuerpo text-[var(--text-secondary)]">
            No hay actividades programadas para esta semana.
          </p>
        ) : (
          <ul className="space-y-2">
            {lista.map((a, i) => (
              <ActividadCard
                key={`${pestana}-${a.id}`}
                actividad={a}
                proyectoId={proyectoId}
                onCrearTarjetas={onCrearTarjetas}
                ocupado={ocupado}
                abiertoInicial={i === 0 && a.estado === "bloqueada"}
              />
            ))}
          </ul>
        )}
      </motion.div>
    </section>
  );
}
