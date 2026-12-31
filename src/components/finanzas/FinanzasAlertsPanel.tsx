"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { diasHastaFecha } from "@/lib/utils/fechaChile";

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmt = (n: number) => formatCLPCanonical(n);

function diasHasta(fechaISO: string): number {
  // Sin fecha válida se trata como "muy lejana": no dispara alerta ni cuenta como vencida.
  return diasHastaFecha(fechaISO) ?? 9999;
}

/** Color semántico del plazo: vencida → error, ≤3 días → warning, resto → muted. */
function colorPlazo(dias: number): string {
  if (dias < 0) return "var(--status-error)";
  if (dias <= 3) return "var(--status-warning)";
  return "var(--text-muted)";
}

interface AlertaItem {
  id: string;
  tipo: "cobro" | "pago";
  entidad: string;
  monto: number;
  dias: number;
  href: string;
}

export function FinanzasAlertsPanel() {
  const { sesion, isAnonymous, loading: authLoading } = useAuth();
  const [alertas, setAlertas] = useState<AlertaItem[]>([]);
  const [kpis, setKpis] = useState({ porCobrar: 0, porPagar: 0, vencidas: 0 });
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const orgId = sesion?.organizationId;
  const claveCarga = !authLoading && !isAnonymous && orgId ? orgId : null;
  const loading = authLoading || (claveCarga !== null && cargadoPara !== claveCarga);

  useEffect(() => {
    if (!claveCarga) return;
    let cancelado = false;

    finanzasApplicationService
      .listarFacturas(claveCarga)
      .then((docs: FacturaFinanzas[]) => {
        if (cancelado) return;
        setError(null);
        const pendientes = docs.filter((f) => f.estado === "Pendiente");
        const esEmitida = (f: FacturaFinanzas) =>
          contieneTexto(f.tipo, "emitida");

        const porCobrar = pendientes
          .filter(esEmitida)
          .reduce((s, f) => s + f.monto, 0);
        const porPagar = pendientes
          .filter((f) => !esEmitida(f))
          .reduce((s, f) => s + f.monto, 0);
        const vencidas = pendientes.filter(
          (f) => diasHasta(f.fechaVencimiento) < 0,
        ).length;
        setKpis({ porCobrar, porPagar, vencidas });

        // Alertas próximas (vencen en <= 14 días o ya vencidas)
        const items: AlertaItem[] = pendientes
          .map((f) => ({
            id: f.id,
            tipo: esEmitida(f) ? ("cobro" as const) : ("pago" as const),
            entidad: f.entidad,
            monto: f.monto,
            dias: diasHasta(f.fechaVencimiento),
            href: esEmitida(f)
              ? "/dashboard/finanzas/cxc"
              : "/dashboard/finanzas/cxp",
          }))
          .filter((a) => a.dias <= 14)
          .sort((a, b) => a.dias - b.dias)
          .slice(0, 5);
        setAlertas(items);
      })
      .catch((e: unknown) => {
        console.error("[FinanzasAlertsPanel]", e);
        if (!cancelado) {
          setError("No se pudieron cargar las alertas financieras.");
        }
      })
      .finally(() => {
        if (!cancelado) setCargadoPara(claveCarga);
      });

    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  // Estilo sereno y «menos es más» (30-dic-2026): sin cuadros de colores que
  // repetían las cifras de arriba ni accesos rápidos que repetían los grupos de
  // la página. Queda lo que no está en otro lado: cuánto suma lo pendiente y
  // qué vence en los próximos 14 días.
  return (
    <section className="flex h-full w-full flex-col" aria-label="Vencimientos próximos">
      <h2 className="mb-2 px-1 text-[13px] font-semibold text-[var(--text-muted)]">Vencimientos próximos</h2>
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl bg-[var(--bg-surface)] shadow-card">
        <dl className="grid grid-cols-2 divide-x divide-[var(--border-subtle)] border-b border-[var(--border-subtle)]">
          <div className="px-4 py-3">
            <dt className="text-[12.5px] text-[var(--text-muted)]">Suma por cobrar</dt>
            <dd className="mt-0.5 truncate text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
              {loading ? "--" : fmt(kpis.porCobrar)}
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="text-[12.5px] text-[var(--text-muted)]">Suma por pagar</dt>
            <dd className="mt-0.5 truncate text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
              {loading ? "--" : fmt(kpis.porPagar)}
            </dd>
          </div>
        </dl>

        {loading && <p className="px-4 py-6 text-center text-[13px] text-[var(--text-muted)]">Cargando vencimientos…</p>}

        {!loading && error && (
          <p role="alert" className="px-4 py-4 text-[13px] text-[var(--status-error)]">
            {error}
          </p>
        )}

        {!loading && !error && alertas.length === 0 && (
          <p className="px-4 py-6 text-center text-[13px] text-[var(--text-secondary)]">
            Sin vencimientos en los próximos 14 días.
          </p>
        )}

        {!loading && !error && alertas.length > 0 && (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {alertas.map((a) => {
              const vencida = a.dias < 0;
              const color = colorPlazo(a.dias);
              return (
                <li key={a.id}>
                  <Link href={a.href} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-[var(--bg-subtle)]">
                    {vencida || a.dias <= 3 ? (
                      <AlertTriangle size={16} aria-hidden className="shrink-0" style={{ color }} />
                    ) : (
                      <span aria-hidden className="w-4 shrink-0" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-[var(--text-primary)]">{a.entidad}</span>
                      <span className="block text-[12.5px] text-[var(--text-muted)]">
                        {a.tipo === "cobro" ? "Cobro" : "Pago"} ·{" "}
                        <span style={{ color }}>
                          {vencida ? `vencida hace ${Math.abs(a.dias)} d` : a.dias === 0 ? "vence hoy" : `vence en ${a.dias} d`}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[14px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {fmt(a.monto)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
