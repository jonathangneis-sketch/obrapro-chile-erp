"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ClipboardPlus, Clock, Link2, Loader2 } from "lucide-react";
import { ETIQUETA_TIPO } from "@/lib/domain/asistentes/lookahead/tarjetas";
import type { SeleccionRestriccion } from "@/lib/domain/asistentes/lookahead/tarjetas";
import type { ActividadEvaluada, Restriccion } from "@/lib/domain/asistentes/lookahead/tipos";
import { ETIQUETA_FUENTE } from "@/lib/export/lookaheadExcel";
import { EstadoMarca } from "./EstadoMarca";
import { BORDE_ESTADO, PESO_TITULO_ESTADO, botonSecundarioClase } from "./estilos";
import { fechaOVacio, textoLiberacion } from "./formato";

interface Props {
  actividad: ActividadEvaluada;
  proyectoId: string;
  /** Crea tarjetas en el Plan semanal; null = acción no disponible. */
  onCrearTarjetas: ((s: SeleccionRestriccion[]) => Promise<unknown>) | null;
  ocupado: boolean;
  /** Abierto desde el inicio (p. ej. la primera bloqueada). */
  abiertoInicial?: boolean;
}

function FilaRestriccion({
  r,
  actividadId,
  proyectoId,
  onCrear,
  ocupado,
}: {
  r: Restriccion;
  actividadId: string;
  proyectoId: string;
  onCrear: Props["onCrearTarjetas"];
  ocupado: boolean;
}) {
  return (
    <li className="min-w-0 border border-[var(--border-default)] bg-[var(--bg-base)] p-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <span className="border border-[var(--text-primary)] px-2 py-0.5 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          {ETIQUETA_TIPO[r.tipo]}
        </span>
        <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">{ETIQUETA_FUENTE[r.fuente]}</span>
        <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          {r.bloqueante ? "Impide iniciar" : "No impide iniciar"}
        </span>
        {r.enRiesgo ? (
          <span className="inline-flex items-center gap-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--status-error)]">
            <Clock size={11} aria-hidden /> En riesgo de no llegar
          </span>
        ) : null}
      </div>
      <p className="mt-2 break-words text-caption font-semibold leading-snug text-[var(--text-primary)]">{r.descripcion}</p>
      {r.detalle ? <p className="mt-2 break-words text-caption leading-relaxed text-[var(--text-secondary)]">{r.detalle}</p> : null}
      <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-2 text-caption @md:grid-cols-2">
        <div>
          <dt className="inline font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">Quién la libera: </dt>
          <dd className={`inline ${r.responsable ? "text-[var(--text-primary)]" : "italic text-[var(--text-secondary)]"}`}>
            {r.responsable ?? "no está registrado en los datos de origen"}
          </dd>
        </div>
        <div>
          <dt className="inline font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">Cuándo: </dt>
          <dd className="inline text-[var(--text-primary)]">{textoLiberacion(r)}</dd>
        </div>
      </dl>
      {r.referencia?.numero ? (
        <p className="mt-2 font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">Origen: {r.referencia.numero}</p>
      ) : null}

      <div className="mt-4">
        {r.tarjetaPlanSemanalId ? (
          <Link
            href={`/dashboard/proyectos/${proyectoId}/plan-semanal`}
            className="inline-flex min-h-11 items-center gap-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] underline underline-offset-4"
          >
            <Link2 size={13} aria-hidden /> Ya tiene tarjeta en el Plan semanal
          </Link>
        ) : onCrear ? (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void onCrear([{ actividadId, restriccionId: r.id }])}
            className={botonSecundarioClase}
          >
            {ocupado ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <ClipboardPlus size={13} aria-hidden />}
            Crear tarjeta en Plan semanal
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** Actividad del lookahead: resumen en una línea y detalle desplegable. */
export function ActividadCard({ actividad: a, proyectoId, onCrearTarjetas, ocupado, abiertoInicial = false }: Props) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  const panelId = useId();
  const sinTarjeta = a.restricciones.filter((r) => !r.tarjetaPlanSemanalId);
  const proxima = a.restricciones.map((r) => r.fechaLiberacion).filter((f): f is string => !!f).sort()[0] ?? null;

  return (
    <li className={`min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] ${BORDE_ESTADO[a.estado]}`}>
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={panelId}
        onClick={() => setAbierto((v) => !v)}
        className="flex min-h-11 w-full min-w-0 items-start gap-4 p-4 text-left transition-colors hover:bg-[var(--bg-elevated)]"
      >
        <span className="min-w-0 flex-1">
          <span className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <EstadoMarca estado={a.estado} />
            {a.inicioVencido ? (
              <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">Inicio ya vencido</span>
            ) : null}
            {a.atrasada && a.diasAtrasoFin !== null ? (
              <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-secondary)]">Atrasada {a.diasAtrasoFin} día(s)</span>
            ) : null}
          </span>
          <span className={`block break-words text-cuerpo leading-snug text-[var(--text-primary)] ${PESO_TITULO_ESTADO[a.estado]}`}>
            {a.codigo ? <span className="font-mono text-caption font-normal text-[var(--text-muted)]">{a.codigo} · </span> : null}
            {a.nombre}
          </span>
          <span className="mt-2 block font-mono text-caption uppercase tracking-wider text-[var(--text-muted)]">
            {a.sinFecha ? "Sin fechas en el cronograma" : `${fechaOVacio(a.inicio)} a ${fechaOVacio(a.fin)}`}
            {a.avance !== null ? ` · avance ${Math.round(a.avance)}%` : " · avance sin dato"}
            {a.restricciones.length > 0
              ? ` · ${a.restricciones.length} restricción(es)${proxima ? ` · primera liberación ${fechaOVacio(proxima)}` : ""}`
              : ""}
          </span>
        </span>
        <ChevronDown size={16} aria-hidden className={`mt-2 shrink-0 text-[var(--text-secondary)] transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence initial={false}>
        {abierto ? (
          <motion.div
            id={panelId}
            key="detalle"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.175 }}
            className="overflow-hidden"
          >
            <div className="space-y-4 border-t border-[var(--border-subtle)] p-4">
              {a.responsable ? (
                <p className="text-caption text-[var(--text-secondary)]">
                  <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">Responsable de la actividad: </span>
                  {a.responsable}
                </p>
              ) : null}

              {a.restricciones.length > 0 ? (
                <>
                  <ul className="space-y-2">
                    {a.restricciones.map((r) => (
                      <FilaRestriccion key={r.id} r={r} actividadId={a.id} proyectoId={proyectoId} onCrear={onCrearTarjetas} ocupado={ocupado} />
                    ))}
                  </ul>
                  {onCrearTarjetas && sinTarjeta.length > 1 ? (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => void onCrearTarjetas(sinTarjeta.map((r) => ({ actividadId: a.id, restriccionId: r.id })))}
                      className={botonSecundarioClase}
                    >
                      <ClipboardPlus size={13} aria-hidden /> Crear {sinTarjeta.length} tarjetas en Plan semanal
                    </button>
                  ) : null}
                </>
              ) : (
                <p className="text-caption leading-relaxed text-[var(--text-secondary)]">
                  {a.estado === "lista"
                    ? "No hay restricciones registradas para esta actividad en los datos cruzados."
                    : "Esta actividad no tiene restricciones puntuales asociadas."}
                </p>
              )}

              {a.cumplidas.length > 0 ? (
                <div>
                  <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Verificado</p>
                  <ul className="space-y-2 text-caption text-[var(--text-secondary)]">
                    {a.cumplidas.map((c, i) => (
                      <li key={i}>
                        <span className="font-semibold">{ETIQUETA_TIPO[c.tipo]}:</span> {c.descripcion}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {a.fuentesSinCruce.length > 0 ? (
                <p className="border-l-2 border-[var(--text-secondary)] pl-2 text-caption leading-relaxed text-[var(--text-secondary)]">
                  No se pudo verificar con: {a.fuentesSinCruce.map((f) => ETIQUETA_FUENTE[f]).join(", ")}. Falta el dato o el vínculo con esta actividad.
                </p>
              ) : null}

              {a.avisos.map((t, i) => (
                <p key={i} className="text-caption leading-relaxed text-[var(--text-secondary)]">
                  {t}
                </p>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}
