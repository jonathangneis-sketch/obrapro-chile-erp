"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import {
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Clock,
  BellRing,
  ArrowRight,
} from "lucide-react";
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

interface KpiTileProps {
  label: string;
  value: string;
  color: string;
  icon: React.ReactNode;
}

/** Tile de KPI: fondo tintado con `color-mix` sobre el token de estado. */
function KpiTile({ label, value, color, icon }: KpiTileProps) {
  return (
    <div
      className="flex flex-col gap-1 p-3 min-w-0"
      style={{
        background: `color-mix(in srgb, ${color} 8%, var(--bg-surface))`,
        border: `1px solid color-mix(in srgb, ${color} 25%, transparent)`,
      }}
    >
      <div className="flex items-center gap-1" style={{ color }}>
        {icon}
        <span className="text-[9.5px] font-mono font-black uppercase tracking-widest">
          {label}
        </span>
      </div>
      <span
        className="text-[12px] font-mono font-black leading-tight whitespace-nowrap tabular-nums truncate"
        style={{ color: "var(--text-primary)" }}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

function SectionTitle({
  dot,
  children,
}: {
  dot: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex items-center gap-2 pb-2"
      style={{ borderBottom: "1px solid var(--border-subtle)" }}
    >
      <span className="w-1.5 h-1.5" style={{ background: dot }} />
      <h3
        className="text-[12px] font-mono font-black uppercase tracking-widest"
        style={{ color: "var(--text-primary)" }}
      >
        {children}
      </h3>
    </div>
  );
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

  return (
    <div
      className="flex flex-col h-full w-full"
      style={{ background: "var(--bg-surface)" }}
    >
      {/* Cabecera */}
      <div
        className="p-5 flex items-center gap-3"
        style={{
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-elevated)",
        }}
      >
        <div
          className="w-8 h-8 flex items-center justify-center"
          style={{
            background: "var(--primary-muted)",
            color: "var(--primary)",
          }}
        >
          <BellRing size={16} strokeWidth={2.5} />
        </div>
        <div className="min-w-0">
          <h2
            className="text-[15px] font-mono font-black tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Alertas Financieras
          </h2>
          <p
            className="text-[10px] font-mono font-bold uppercase tracking-widest mt-0.5"
            style={{ color: "var(--text-muted)" }}
          >
            Vencimientos y cartera
          </p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-6 overflow-y-auto flex-1">
        {/* KPIs rápidos */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(132px,1fr))] gap-3">
          <KpiTile
            label="Por Cobrar"
            value={loading ? "--" : fmt(kpis.porCobrar)}
            color="var(--status-success)"
            icon={<TrendingUp size={12} />}
          />
          <KpiTile
            label="Por Pagar"
            value={loading ? "--" : fmt(kpis.porPagar)}
            color="var(--status-error)"
            icon={<TrendingDown size={12} />}
          />
          <KpiTile
            label="Vencidas"
            value={loading ? "--" : String(kpis.vencidas)}
            color="var(--status-warning)"
            icon={<Clock size={12} />}
          />
        </div>

        {/* Lista de alertas */}
        <div className="flex flex-col gap-3">
          <SectionTitle dot="var(--status-warning)">
            Vencimientos próximos
          </SectionTitle>

          {loading && (
            <div
              className="text-[12px] text-center py-4"
              style={{ color: "var(--text-muted)" }}
            >
              Cargando alertas...
            </div>
          )}

          {!loading && error && (
            <div
              role="alert"
              className="text-[12px] p-3"
              style={{
                color: "var(--status-error)",
                background:
                  "color-mix(in srgb, var(--status-error) 8%, var(--bg-surface))",
                border:
                  "1px solid color-mix(in srgb, var(--status-error) 30%, transparent)",
              }}
            >
              {error}
            </div>
          )}

          {!loading && !error && alertas.length === 0 && (
            <div className="text-center py-6">
              <div
                className="w-10 h-10 flex items-center justify-center mx-auto mb-3"
                style={{
                  background:
                    "color-mix(in srgb, var(--status-success) 12%, var(--bg-surface))",
                }}
              >
                <TrendingUp
                  size={18}
                  style={{ color: "var(--status-success)" }}
                />
              </div>
              <p
                className="text-[12px] font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                Sin vencimientos en los próximos 14 días
              </p>
            </div>
          )}

          {!loading &&
            !error &&
            alertas.map((a) => {
              const vencida = a.dias < 0;
              const color = colorPlazo(a.dias);
              const tipoColor =
                a.tipo === "cobro"
                  ? "var(--status-success)"
                  : "var(--status-error)";
              return (
                <Link
                  key={a.id}
                  href={a.href}
                  className="flex gap-3 p-3 hover:bg-[var(--bg-elevated)]"
                  style={{ border: "1px solid transparent" }}
                >
                  <div className="mt-0.5 shrink-0">
                    <AlertTriangle size={15} style={{ color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-[12px] font-bold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {a.entidad}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span
                        className="text-[10px] font-mono font-black px-1.5 py-0.5"
                        style={{
                          color: tipoColor,
                          background: `color-mix(in srgb, ${tipoColor} 12%, transparent)`,
                        }}
                      >
                        {a.tipo === "cobro" ? "COBRO" : "PAGO"}
                      </span>
                      <span
                        className="text-[10px] font-mono font-bold"
                        style={{ color }}
                      >
                        {vencida
                          ? `Vencida ${Math.abs(a.dias)}d`
                          : a.dias === 0
                            ? "Hoy"
                            : `${a.dias}d`}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className="text-[12px] font-black font-mono whitespace-nowrap tabular-nums"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {fmt(a.monto)}
                    </p>
                  </div>
                </Link>
              );
            })}
        </div>

        {/* Acceso rápido */}
        <div className="mt-auto">
          <div className="mb-3">
            <SectionTitle dot="var(--primary)">Acceso rápido</SectionTitle>
          </div>
          <div className="flex flex-col gap-2">
            {[
              {
                label: "Flujo de Caja",
                href: "/dashboard/finanzas/flujo-caja",
                desc: "Proyección 8 semanas",
              },
              {
                label: "Libros de Compras y Ventas",
                href: "/dashboard/finanzas/libros",
                desc: "Registro mensual para el SII",
              },
              {
                label: "Tributario F29",
                href: "/dashboard/finanzas/tributario",
                desc: "Calcular IVA mensual",
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between gap-2 p-3 hover:bg-[var(--bg-elevated)]"
                style={{ border: "1px solid var(--border-subtle)" }}
              >
                <div className="min-w-0">
                  <p
                    className="text-[12px] font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {item.label}
                  </p>
                  <p
                    className="text-[10px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {item.desc}
                  </p>
                </div>
                <ArrowRight size={14} style={{ color: "var(--text-muted)" }} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
