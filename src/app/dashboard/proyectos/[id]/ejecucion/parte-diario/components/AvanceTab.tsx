"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Circle, Minus, Plus } from "lucide-react";
import {
  B2BBadge,
  B2BButton,
  B2BEmptyState,
  B2BInput,
  B2BPanel,
} from "@/components/b2b";
import { formatNumeroDecimal } from "@/lib/formato";
import { useParteDiarioStore } from "../store";

/**
 * Avance físico del día. La cantidad que se ingresa acá se guarda en
 * `partes_diarios/{fecha}.avance[]` y, al guardar, la API la aplica como delta
 * sobre `presupuesto_partidas.cantidadEjecutada`; desde ahí la leen EDP,
 * reporte semanal, curva S y EVM. No hay una segunda fuente de verdad.
 */
export function AvanceTab() {
  const { partidas, setCantidadHoy } = useParteDiarioStore();

  const totalPartidas = partidas.length;
  const conAvance = partidas.filter((p) => p.cantidadHoy > 0).length;
  const pctAvanceDia =
    totalPartidas === 0 ? 0 : Math.round((conAvance / totalPartidas) * 100);
  const colorDia =
    pctAvanceDia >= 80
      ? "var(--status-success)"
      : pctAvanceDia >= 40
        ? "var(--status-warning)"
        : "var(--primary)";

  if (totalPartidas === 0) {
    return (
      <B2BEmptyState
        titulo="Sin partidas de presupuesto"
        detalle="Carga el presupuesto maestro de la obra para registrar el avance físico del día."
      />
    );
  }

  return (
    <div className="space-y-4">
      <B2BPanel
        relleno="normal"
        marcas
        className="flex items-center justify-between gap-4"
      >
        <div className="min-w-0">
          <p className="font-mono text-caption font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Avance registrado hoy
          </p>
          <p className="mt-2 font-mono text-titulo font-black leading-none text-[var(--primary)]">
            {conAvance}{" "}
            <span className="text-cuerpo font-bold text-[var(--text-muted)]">
              / {totalPartidas} partidas
            </span>
          </p>
        </div>
        <svg
          width="52"
          height="52"
          viewBox="0 0 52 52"
          className="shrink-0"
          aria-hidden
        >
          <circle
            cx="26"
            cy="26"
            r="22"
            fill="none"
            stroke="var(--border-default)"
            strokeWidth="4"
          />
          <circle
            cx="26"
            cy="26"
            r="22"
            fill="none"
            stroke={colorDia}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 22}`}
            strokeDashoffset={`${2 * Math.PI * 22 * (1 - pctAvanceDia / 100)}`}
            style={{
              transform: "rotate(-90deg)",
              transformOrigin: "50% 50%",
              transition: "stroke-dashoffset 0.5s ease",
            }}
          />
          <text
            x="26"
            y="30"
            textAnchor="middle"
            className="font-mono text-caption font-black"
            fill="var(--text-primary)"
          >
            {pctAvanceDia}%
          </text>
        </svg>
      </B2BPanel>

      <p className="pl-1 text-caption text-[var(--text-muted)]">
        Ingresa la{" "}
        <strong className="text-[var(--text-primary)]">cantidad</strong>{" "}
        ejecutada hoy por cada partida.
      </p>

      <div className="space-y-2">
        {partidas.map((p) => {
          const cantidadTotalValida = p.cantidadTotal > 0;
          const acumulado = p.cantidadAcumulada + p.cantidadHoy;
          const pctAcumulado = cantidadTotalValida
            ? Math.round((acumulado / p.cantidadTotal) * 100)
            : 0;
          // Sobrecubicación: se avisa y se deja guardar.
          const exceso = cantidadTotalValida ? acumulado - p.cantidadTotal : 0;
          const superado = exceso > 0.005;
          const restante = cantidadTotalValida
            ? Math.max(0, p.cantidadTotal - acumulado)
            : 0;
          const completada = p.cantidadHoy > 0;
          const claseBarra = superado
            ? "bg-[var(--status-warning)]"
            : pctAcumulado >= 100
              ? "bg-[var(--status-success)]"
              : pctAcumulado >= 70
                ? "bg-[var(--status-warning)]"
                : "bg-[var(--primary)]";

          return (
            <motion.div key={p.id} layout>
              <B2BPanel
                className={
                  completada ? "border-[var(--status-success)]" : undefined
                }
              >
                <div className="px-4 pb-2 pt-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <B2BBadge tono="neutro">{p.especialidad}</B2BBadge>
                      <p className="mt-2 text-caption font-bold leading-tight text-[var(--text-primary)]">
                        {p.nombre}
                      </p>
                    </div>
                    {completada ? (
                      <CheckCircle2
                        size={20}
                        aria-hidden
                        className="shrink-0 text-[var(--status-success)]"
                      />
                    ) : (
                      <Circle
                        size={20}
                        aria-hidden
                        className="shrink-0 text-[var(--border-strong)]"
                      />
                    )}
                  </div>

                  <div className="mt-4">
                    <div className="mb-2 flex justify-between gap-2">
                      <span className="text-caption text-[var(--text-muted)]">
                        {cantidadTotalValida
                          ? `Acumulado: ${formatNumeroDecimal(acumulado, 1)} ${p.unidad} / ${formatNumeroDecimal(p.cantidadTotal, 1)} ${p.unidad}`
                          : "Sin cantidad de contrato registrada"}
                      </span>
                      <span
                        className={
                          superado
                            ? "font-mono text-caption font-bold tabular-nums text-[var(--status-warning)]"
                            : pctAcumulado >= 100
                            ? "font-mono text-caption font-bold tabular-nums text-[var(--status-success)]"
                            : "font-mono text-caption font-bold tabular-nums text-[var(--text-secondary)]"
                        }
                      >
                        {pctAcumulado}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden bg-[var(--bg-elevated)]">
                      <motion.div
                        className={`h-full ${claseBarra}`}
                        animate={{ width: `${Math.min(100, pctAcumulado)}%` }}
                        transition={{ duration: 0.4, ease: "easeOut" }}
                      />
                    </div>
                    {superado && (
                      <p role="status" className="mt-2 text-caption text-[var(--text-primary)]">
                        <strong>
                          Supera en {formatNumeroDecimal(exceso, 2)} {p.unidad} la
                          cantidad del presupuesto.
                        </strong>{" "}
                        Puedes guardarlo igual. Revisa si es un aumento de obra o
                        un error al escribir.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[var(--border-subtle)] px-4 pb-4 pt-4">
                  <div className="min-w-0">
                    <p className="mb-2 font-mono text-caption font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      Cantidad hoy ({p.unidad})
                    </p>
                    <p className="text-caption text-[var(--text-muted)]">
                      Restante: {formatNumeroDecimal(restante, 1)} {p.unidad}
                    </p>
                  </div>

                  <div className="ml-auto flex shrink-0 items-center gap-2">
                    <B2BButton
                      type="button"
                      variant="outline"
                      tamano="icono"
                      icon={Minus}
                      aria-label={`Restar una unidad a ${p.nombre}`}
                      onClick={() => setCantidadHoy(p.id, p.cantidadHoy - 1)}
                      className="h-11 w-11"
                    />

                    <div className="w-20 shrink-0">
                      <B2BInput
                        aria-label={`Cantidad ejecutada hoy de ${p.nombre}`}
                        type="number"
                        min={0}
                        step={0.5}
                        value={p.cantidadHoy === 0 ? "" : p.cantidadHoy}
                        onChange={(event) =>
                          setCantidadHoy(
                            p.id,
                            Number.parseFloat(event.target.value) || 0,
                          )
                        }
                        placeholder="0"
                        inputMode="decimal"
                        className="h-11 py-0 text-center text-titulo font-black tabular-nums"
                      />
                    </div>

                    <B2BButton
                      type="button"
                      tamano="icono"
                      icon={Plus}
                      aria-label={`Sumar una unidad a ${p.nombre}`}
                      onClick={() => setCantidadHoy(p.id, p.cantidadHoy + 1)}
                      className="h-11 w-11"
                    />
                  </div>
                </div>
              </B2BPanel>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
