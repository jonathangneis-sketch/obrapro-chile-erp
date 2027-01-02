"use client";

/**
 * Marco común de la ingeniería guiada por pasos.
 *
 *   Encabezado único → pasos (izquierda en escritorio, arriba en celular)
 *   → contenido del paso → barra fija con cifras clave y pendientes.
 *
 * Todas las especialidades lo usan igual: Tipo → Datos → captura → Cálculo →
 * Revisión → Documentos. Un pendiente es un botón: lleva al paso que lo resuelve.
 */

import type { LucideIcon } from "lucide-react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Lock, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  pasoAnterior,
  pasoSiguiente,
  type DefinicionPaso,
  type EstadoPaso,
  type Pendiente,
} from "@/lib/ingenieria/flujo/flujo";

export interface CifraResumen {
  etiqueta: string;
  valor: string;
}

export interface FlujoPasosProps {
  icono?: LucideIcon;
  seccion?: string;
  titulo: string;
  descripcion?: string;
  /** Etiqueta de estado a la derecha del encabezado, p. ej. «En progreso». */
  estado?: ReactNode;
  pasos: readonly DefinicionPaso[];
  pasoActual: string;
  estados: Record<string, EstadoPaso>;
  pendientes: readonly Pendiente[];
  cifras?: readonly CifraResumen[];
  onIrA: (pasoId: string) => void;
  /** Tarjeta de primera vez; se muestra hasta que se cierra. */
  intro?: { visible: boolean; texto: string; onCerrar: () => void };
  guardando?: boolean;
  /** Acciones extra junto a Anterior/Siguiente (p. ej. «Generar PDF» en Documentos). */
  accionesPaso?: ReactNode;
  children: ReactNode;
}

const MARCA_ESTADO: Record<EstadoPaso, { etiqueta: string; clase: string }> = {
  completo: { etiqueta: "Completo", clase: "text-[var(--status-success)]" },
  "con-problemas": {
    etiqueta: "Con problemas",
    clase: "text-[var(--status-error)]",
  },
  pendiente: { etiqueta: "Pendiente", clase: "text-[var(--text-muted)]" },
  opcional: { etiqueta: "Opcional", clase: "text-[var(--text-muted)]" },
  bloqueado: {
    etiqueta: "Bloqueado",
    clase: "text-[var(--status-warning)]",
  },
};

function MarcaPaso({ estado, numero }: { estado: EstadoPaso; numero: number }) {
  const base =
    "flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-caption font-bold";
  if (estado === "completo") {
    return (
      <span
        className={`${base} border-[var(--status-success)] text-[var(--status-success)]`}
        aria-hidden
      >
        <Check size={12} />
      </span>
    );
  }
  if (estado === "con-problemas") {
    return (
      <span
        className={`${base} border-[var(--status-error)] text-[var(--status-error)]`}
        aria-hidden
      >
        !
      </span>
    );
  }
  if (estado === "bloqueado") {
    return (
      <span
        className={`${base} border-[var(--status-warning)] text-[var(--status-warning)]`}
        aria-hidden
      >
        <Lock size={11} />
      </span>
    );
  }
  return (
    <span
      className={`${base} border-[var(--border-default)] text-[var(--text-muted)]`}
      aria-hidden
    >
      {numero}
    </span>
  );
}

export function FlujoPasos({
  icono,
  seccion = "Ingeniería",
  titulo,
  descripcion,
  estado,
  pasos,
  pasoActual,
  estados,
  pendientes,
  cifras = [],
  onIrA,
  intro,
  guardando,
  accionesPaso,
  children,
}: FlujoPasosProps) {
  const anterior = pasoAnterior(pasos, pasoActual);
  const siguiente = pasoSiguiente(pasos, pasoActual);
  const actual = pasos.find((p) => p.id === pasoActual);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-6 md:px-8">
      <EncabezadoPagina
        icono={icono}
        seccion={seccion}
        titulo={titulo}
        descripcion={descripcion}
        acciones={
          <>
            {guardando && (
              <span className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
                Guardando…
              </span>
            )}
            {estado}
          </>
        }
      />

      {intro?.visible && (
        <B2BPanel relleno="normal" className="mb-6 flex items-start justify-between gap-4" role="note">
          <p className="max-w-3xl text-cuerpo leading-relaxed text-[var(--text-secondary)]">
            {intro.texto}
          </p>
          <button
            type="button"
            onClick={intro.onCerrar}
            aria-label="Cerrar la guía"
            className="shrink-0 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X size={16} />
          </button>
        </B2BPanel>
      )}

      <div className="grid gap-6 @container lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Pasos de la especialidad" className="min-w-0">
          <ol data-fila-ajustable className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-2 lg:overflow-visible lg:pb-0">
            {pasos.map((paso, i) => {
              const est = estados[paso.id] ?? "pendiente";
              const activo = paso.id === pasoActual;
              return (
                <li key={paso.id} className="shrink-0 lg:shrink">
                  <button
                    type="button"
                    onClick={() => onIrA(paso.id)}
                    aria-current={activo ? "step" : undefined}
                    className={`flex w-full items-center gap-4 border px-4 py-2 text-left transition-colors ${
                      activo
                        ? "border-[var(--text-primary)] bg-[var(--bg-surface)]"
                        : "border-transparent hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    <MarcaPaso estado={est} numero={i + 1} />
                    <span className="min-w-0">
                      <span className="block font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
                        {paso.titulo}
                      </span>
                      <span
                        className={`block font-mono text-caption ${MARCA_ESTADO[est].clase}`}
                      >
                        {MARCA_ESTADO[est].etiqueta}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <section aria-live="polite" className="min-w-0">
          {actual && (
            <div className="mb-4">
              <h2 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Paso {pasos.findIndex((p) => p.id === actual.id) + 1} ·{" "}
                {actual.titulo}
              </h2>
              {actual.descripcion && (
                <p className="mt-2 text-cuerpo text-[var(--text-secondary)]">
                  {actual.descripcion}
                </p>
              )}
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={pasoActual}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.175 }}
              className="min-w-0"
            >
              {children}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-default)] pt-4">
            <B2BButton
              variant="outline"
              icon={ArrowLeft}
              disabled={!anterior}
              onClick={() => anterior && onIrA(anterior)}
            >
              Anterior
            </B2BButton>
            <div className="flex flex-wrap items-center gap-2">
              {accionesPaso}
              <B2BButton
                icon={ArrowRight}
                disabled={!siguiente}
                onClick={() => siguiente && onIrA(siguiente)}
              >
                Siguiente
              </B2BButton>
            </div>
          </div>
        </section>
      </div>

      <div
        role="region"
        aria-label="Resumen del proyecto"
        className="sticky bottom-0 z-30 -mx-4 mt-8 border-t border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 md:-mx-8 md:px-8 max-lg:bottom-[calc(var(--bottom-nav-h,0px)+env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 py-2">
          {cifras.map((c) => (
            <div key={c.etiqueta} className="min-w-0">
              <span className="block font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
                {c.etiqueta}
              </span>
              <span className="block font-mono text-cuerpo font-bold tabular-nums text-[var(--text-primary)]">
                {c.valor}
              </span>
            </div>
          ))}
          <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2">
            {pendientes.length === 0 ? (
              <B2BBadge tono="ok">Sin pendientes</B2BBadge>
            ) : (
              <details className="relative">
                <summary className="flex cursor-pointer list-none items-center gap-2 py-2 px-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--status-warning)]">
                  <AlertTriangle size={14} aria-hidden />
                  {pendientes.length} pendiente
                  {pendientes.length === 1 ? "" : "s"}
                </summary>
                <ul className="absolute bottom-full right-0 mb-2 max-h-72 w-[min(22rem,90vw)] overflow-y-auto border border-[var(--text-primary)] bg-[var(--bg-surface)] p-2">
                  {pendientes.map((p, i) => (
                    <li key={`${p.pasoId}-${i}`}>
                      <button
                        type="button"
                        onClick={() => onIrA(p.pasoId)}
                        className="flex w-full items-start gap-2 px-2 py-2 text-left text-caption text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <span
                          aria-hidden
                          className={`mt-2 h-2 w-2 shrink-0 ${
                            p.tipo === "problema"
                              ? "bg-[var(--status-error)]"
                              : "bg-[var(--status-warning)]"
                          }`}
                        />
                        {p.texto}
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
