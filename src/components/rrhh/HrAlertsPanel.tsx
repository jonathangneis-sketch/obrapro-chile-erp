"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, BellRing, Cake, CalendarClock, Loader2, ShieldAlert } from "lucide-react";
import type { VencimientosRRHH } from "@/hooks/useVencimientosRRHH";

/**
 * Panel "Alertas y Eventos" del hub de RRHH.
 *
 * Recibe los datos del hub (useVencimientosRRHH) en vez de pedirlos por su
 * cuenta, para que el KPI de cumplimiento y este panel no puedan discrepar.
 *
 * Si la lectura falló se muestra el error: antes el fallo caía en
 * "No hay alertas críticas vigentes", un falso "todo en orden".
 */
export function HrAlertsPanel({ datos }: { datos: VencimientosRRHH }) {
  const { loading, error, alertas, cumpleanos } = datos;

  const criticas = alertas.filter(
    (a) => a.nivel === "vencido" || a.nivel === "critico" || a.nivel === "urgente",
  );
  const proximos = alertas.filter((a) => a.nivel === "proximo");
  const hoy = new Date().getDate();
  const cumpleHoy = cumpleanos.find((c) => c.esHoy);
  const proximosCumples = cumpleanos.filter((c) => !c.esHoy && c.dia >= hoy).slice(0, 3);

  return (
    <div className="flex h-full w-full flex-col bg-[var(--bg-surface)]">
      <div className="flex items-center justify-between border-b border-[var(--text-primary)] p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center border border-[var(--text-primary)] text-[var(--text-primary)]">
            <BellRing size={16} strokeWidth={2.5} />
          </div>
          <div>
            <h2 className="font-mono text-[13px] font-black uppercase tracking-widest text-[var(--text-primary)]">
              Alertas y Eventos
            </h2>
            <p className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Centro de notificaciones
            </p>
          </div>
        </div>
        {loading && <Loader2 className="animate-spin text-[var(--text-muted)]" size={16} aria-label="Cargando" />}
      </div>

      <div className="flex flex-col gap-8 overflow-y-auto p-5">
        {error ? (
          <div role="alert" className="flex gap-3 border border-[var(--status-error)] p-3">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-[var(--status-error)]" />
            <div>
              <p className="font-mono text-[12px] font-bold text-[var(--text-primary)]">{error}</p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                No se muestra "sin alertas" porque no se pudo comprobar. Recarga la página; si persiste, revisa{" "}
                <Link href="/dashboard/rrhh/vencimientos" className="underline underline-offset-2">
                  Vencimientos y Alertas
                </Link>
                .
              </p>
            </div>
          </div>
        ) : (
          <>
            <section className="flex flex-col gap-3">
              <h3 className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2 font-mono text-[11px] font-black uppercase tracking-widest text-[var(--text-primary)]">
                <span className="h-1.5 w-1.5 bg-[var(--primary)]" />
                Requieren acción ({loading ? "…" : criticas.length})
              </h3>
              {!loading && criticas.length === 0 && (
                <p className="text-[13px] text-[var(--text-muted)]">Sin vencimientos pendientes.</p>
              )}
              {criticas.slice(0, 5).map((a) => (
                <div key={`${a.trabajadorId}-${a.tipo}-${a.detalle}`} className="flex gap-3 border border-[var(--border-subtle)] p-3">
                  <AlertTriangle
                    size={16}
                    className={`mt-0.5 shrink-0 ${a.nivel === "vencido" ? "text-[var(--status-error)]" : "text-[var(--status-warning)]"}`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold text-[var(--text-primary)]">{a.trabajadorNombre}</p>
                    <p className="text-[12px] leading-snug text-[var(--text-secondary)]">
                      {a.detalle}
                      {a.diasRestantes !== null && a.diasRestantes >= 0 && ` (en ${a.diasRestantes} días)`}
                      {a.diasRestantes !== null && a.diasRestantes < 0 && ` (vencido hace ${Math.abs(a.diasRestantes)} días)`}
                    </p>
                  </div>
                </div>
              ))}
              {criticas.length > 5 && (
                <Link
                  href="/dashboard/rrhh/vencimientos"
                  className="font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--primary)] hover:underline"
                >
                  Ver las {criticas.length} →
                </Link>
              )}
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2 font-mono text-[11px] font-black uppercase tracking-widest text-[var(--text-primary)]">
                <CalendarClock size={12} />
                Próximos 30 días ({loading ? "…" : proximos.length})
              </h3>
              {!loading && proximos.length === 0 && (
                <p className="text-[13px] text-[var(--text-muted)]">Sin eventos en los próximos 30 días.</p>
              )}
              {proximos.slice(0, 3).map((e) => (
                <div key={`${e.trabajadorId}-${e.tipo}-${e.detalle}`} className="flex items-start justify-between gap-2 border border-[var(--border-subtle)] p-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[var(--text-primary)]">{e.detalle}</p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">{e.trabajadorNombre}</p>
                  </div>
                  {e.fechaVencimiento && (
                    <span className="shrink-0 border border-[var(--border-default)] px-2 py-1 font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                      {e.fechaVencimiento}
                    </span>
                  )}
                </div>
              ))}
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2 font-mono text-[11px] font-black uppercase tracking-widest text-[var(--text-primary)]">
                <Cake size={12} />
                Cumpleaños del mes ({loading ? "…" : cumpleanos.length})
              </h3>
              {cumpleHoy && (
                <p className="border border-[var(--primary)] p-3 text-[13px] font-bold text-[var(--text-primary)]">
                  Hoy: {cumpleHoy.trabajadorNombre}
                </p>
              )}
              {proximosCumples.map((c) => (
                <div key={c.trabajadorId} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="truncate text-[var(--text-secondary)]">{c.trabajadorNombre}</span>
                  <span className="shrink-0 font-mono font-bold text-[var(--text-primary)]">{c.dia}</span>
                </div>
              ))}
              {!loading && cumpleanos.length === 0 && (
                <p className="text-[13px] text-[var(--text-muted)]">Sin cumpleaños este mes.</p>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
