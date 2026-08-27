"use client";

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

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

function diasHasta(fechaISO: string): number {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fecha = new Date(fechaISO);
  fecha.setHours(0, 0, 0, 0);
  return Math.round((fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || isAnonymous || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    const orgId = sesion.organizationId;

    finanzasApplicationService
      .listarFacturas(orgId)
      .then((docs: FacturaFinanzas[]) => {
        const pendientes = docs.filter((f) => f.estado === "Pendiente");

        // KPIs de alto nivel
        const porCobrar = pendientes
          .filter((f) => f.tipo.toLowerCase().includes("emitida"))
          .reduce((s, f) => s + f.monto, 0);
        const porPagar = pendientes
          .filter((f) => f.tipo.toLowerCase().includes("recibida"))
          .reduce((s, f) => s + f.monto, 0);
        const vencidas = pendientes.filter(
          (f) => new Date(f.fechaVencimiento) < new Date()
        ).length;
        setKpis({ porCobrar, porPagar, vencidas });

        // Alertas proximas (vencen en <= 14 dias o ya vencidas)
        const items: AlertaItem[] = pendientes
          .map((f) => ({
            id: f.id,
            tipo: f.tipo.toLowerCase().includes("emitida")
              ? ("cobro" as const)
              : ("pago" as const),
            entidad: f.entidad,
            monto: f.monto,
            dias: diasHasta(f.fechaVencimiento),
            href: f.tipo.toLowerCase().includes("emitida")
              ? "/dashboard/finanzas/cxc"
              : "/dashboard/finanzas/cxp",
          }))
          .filter((a) => a.dias <= 14)
          .sort((a, b) => a.dias - b.dias)
          .slice(0, 5);
        setAlertas(items);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [sesion?.organizationId, authLoading, isAnonymous]);

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-zinc-900">
      {/* Cabecera */}
      <div className="p-5 border-b border-black/[0.05] dark:border-white/[0.05] flex items-center gap-3 bg-zinc-50 dark:bg-zinc-900/50">
        <div className="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
          <BellRing size={16} strokeWidth={2.5} />
        </div>
        <div>
          <h2 className="text-[15px] font-black text-zinc-800 dark:text-zinc-100 tracking-tight">
            Alertas Financieras
          </h2>
          <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">
            Panel de Control Activo
          </p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-6 overflow-y-auto flex-1">
        {/* KPIs rapidos */}
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-500/10">
            <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <TrendingUp size={12} />
              <span className="text-[9px] font-black uppercase tracking-widest">
                Por Cobrar
              </span>
            </div>
            <span className="text-[12px] font-black text-emerald-700 dark:text-emerald-300 leading-tight">
              {loading ? "--" : fmt(kpis.porCobrar)}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-500/10">
            <div className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
              <TrendingDown size={12} />
              <span className="text-[9px] font-black uppercase tracking-widest">
                Por Pagar
              </span>
            </div>
            <span className="text-[12px] font-black text-rose-700 dark:text-rose-300 leading-tight">
              {loading ? "--" : fmt(kpis.porPagar)}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-500/10">
            <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <Clock size={12} />
              <span className="text-[9px] font-black uppercase tracking-widest">
                Vencidas
              </span>
            </div>
            <span className="text-[12px] font-black text-amber-700 dark:text-amber-300 leading-tight">
              {loading ? "--" : kpis.vencidas}
            </span>
          </div>
        </div>

        {/* Lista de alertas */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 pb-2 border-b border-black/[0.05] dark:border-white/[0.05]">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <h3 className="text-[12px] font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-widest">
              Vencimientos Proximos
            </h3>
          </div>

          {loading && (
            <div className="text-[12px] text-zinc-400 text-center py-4">
              Cargando alertas...
            </div>
          )}

          {!loading && alertas.length === 0 && (
            <div className="text-center py-6">
              <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-3">
                <TrendingUp size={18} className="text-emerald-500" />
              </div>
              <p className="text-[12px] font-semibold text-zinc-500 dark:text-zinc-400">
                Sin vencimientos en los proximos 14 dias
              </p>
            </div>
          )}

          {!loading &&
            alertas.map((a) => {
              const vencida = a.dias < 0;
              const urgente = a.dias >= 0 && a.dias <= 3;
              return (
                <Link
                  key={a.id}
                  href={a.href}
                  className="group flex gap-3 p-3 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors border border-transparent hover:border-black/[0.03] dark:hover:border-white/[0.03]"
                >
                  <div className="mt-0.5 shrink-0">
                    <AlertTriangle
                      size={15}
                      className={
                        vencida
                          ? "text-red-500"
                          : urgente
                            ? "text-amber-500"
                            : "text-zinc-400"
                      }
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold text-zinc-700 dark:text-zinc-300 truncate">
                      {a.entidad}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span
                        className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                          a.tipo === "cobro"
                            ? "bg-emerald-500/10 text-emerald-600"
                            : "bg-rose-500/10 text-rose-600"
                        }`}
                      >
                        {a.tipo === "cobro" ? "COBRO" : "PAGO"}
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          vencida
                            ? "text-red-500"
                            : urgente
                              ? "text-amber-500"
                              : "text-zinc-400"
                        }`}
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
                    <p className="text-[12px] font-black font-mono text-zinc-700 dark:text-zinc-200">
                      {fmt(a.monto)}
                    </p>
                  </div>
                </Link>
              );
            })}
        </div>

        {/* Acceso rapido */}
        <div className="mt-auto">
          <div className="flex items-center gap-2 pb-2 border-b border-black/[0.05] dark:border-white/[0.05] mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            <h3 className="text-[12px] font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-widest">
              Acceso Rapido
            </h3>
          </div>
          <div className="flex flex-col gap-2">
            {[
              {
                label: "Flujo de Caja",
                href: "/dashboard/finanzas/flujo-caja",
                desc: "Proyeccion 8 semanas",
              },
              {
                label: "Control Center CFO",
                href: "/dashboard/finanzas/control-center",
                desc: "Vista ejecutiva",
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
                className="flex items-center justify-between p-3 rounded-xl bg-zinc-50/50 dark:bg-zinc-800/20 border border-black/[0.02] dark:border-white/[0.02] hover:bg-zinc-100/50 dark:hover:bg-zinc-800/40 transition-colors group"
              >
                <div>
                  <p className="text-[12px] font-bold text-zinc-700 dark:text-zinc-300">
                    {item.label}
                  </p>
                  <p className="text-[10px] text-zinc-400">{item.desc}</p>
                </div>
                <ArrowRight
                  size={14}
                  className="text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-200 transition-colors"
                />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
