"use client";

import React, { useEffect, useState } from "react";
import {
  FileText,
  DollarSign,
  CreditCard,
  Building2,
  PieChart,
  LineChart,
  Wallet,
  BookOpen,
  FileMinus2,
  AlertOctagon,
  Receipt,
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { FinanzasAlertsPanel } from "@/components/finanzas/FinanzasAlertsPanel";
import { useAuth } from "@/contexts/AuthContext";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import { esFechaVencida } from "@/lib/utils/fechaChile";

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

interface ResumenHub {
  pendientesCobro: number;
  pendientesPago: number;
  vencidas: number;
  montoVencido: number;
}

const RESUMEN_VACIO: ResumenHub = {
  pendientesCobro: 0,
  pendientesPago: 0,
  vencidas: 0,
  montoVencido: 0,
};

function calcularResumen(facturas: FacturaFinanzas[]): ResumenHub {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const r = { ...RESUMEN_VACIO };
  for (const f of facturas) {
    if (f.estado !== "Pendiente") continue;
    if (f.tipo.toLowerCase().startsWith("emitida")) r.pendientesCobro += 1;
    else r.pendientesPago += 1;
    if (esFechaVencida(f.fechaVencimiento, hoy)) {
      r.vencidas += 1;
      r.montoVencido += f.monto;
    }
  }
  return r;
}

export default function FinanzasHubPage() {
  const { sesion, isAnonymous, loading: authLoading } = useAuth();
  const [resumen, setResumen] = useState<ResumenHub>(RESUMEN_VACIO);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (isAnonymous || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    let cancelado = false;
    finanzasApplicationService
      .listarFacturas(sesion.organizationId)
      .then((docs) => {
        if (!cancelado) setResumen(calcularResumen(docs));
      })
      .catch((e: unknown) => {
        console.error("[FinanzasHub]", e);
        if (!cancelado) setErrorCarga(true);
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [sesion?.organizationId, authLoading, isAnonymous]);

  const val = (n: number) => (loading || errorCarga ? "--" : String(n));

  return (
    <div
      className="flex flex-col p-4 @md:p-6 @5xl:p-8 min-h-full"
      style={{ background: "var(--bg-surface)" }}
    >
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div
          className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-6 pb-6"
          style={{ borderBottom: "1px solid var(--text-primary)" }}
        >
          <div className="min-w-0">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 mb-4"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--text-primary)",
              }}
            >
              <span className="w-2 h-2" style={{ background: "var(--primary)" }} />
              <p
                className="text-[10px] font-mono font-bold uppercase tracking-widest"
                style={{ color: "var(--text-primary)" }}
              >
                Centro de Operaciones
              </p>
            </div>

            <h1
              className="text-3xl @md:text-4xl @3xl:text-5xl font-mono font-black uppercase tracking-tight break-words"
              style={{ color: "var(--text-primary)" }}
            >
              Dirección de Finanzas
            </h1>
            <p
              className="text-sm font-mono mt-4 max-w-2xl leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Facturación, cuentas por cobrar y pagar, notas de crédito y débito,
              libros de compras y ventas, presupuestos, flujo de caja y
              consolidación tributaria en una sola vista.
            </p>
          </div>
        </div>

        {/* ── ROW 2: Métricas (datos reales de facturación) ── */}
        {errorCarga && (
          <p
            role="alert"
            className="text-[11px] font-mono px-4 py-2"
            style={{
              color: "var(--status-error)",
              border: "1px solid var(--status-error)",
              background: "var(--bg-elevated)",
            }}
          >
            No se pudo cargar el resumen de facturación. Recarga la página o revisa tu conexión.
          </p>
        )}
        <div className="grid grid-cols-1 @3xl:grid-cols-3 gap-4">
          <div
            className="p-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-w-0"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--text-primary)",
            }}
          >
            <div className="flex flex-col gap-2 min-w-0">
              <span
                className="text-[10px] font-mono font-black uppercase tracking-widest flex items-center gap-2"
                style={{ color: "var(--text-muted)" }}
              >
                <Receipt size={14} /> Por cobrar
              </span>
              <div
                className="text-4xl font-mono font-black whitespace-nowrap tabular-nums"
                style={{ color: "var(--text-primary)" }}
              >
                {val(resumen.pendientesCobro)}
                <span className="text-lg" style={{ color: "var(--text-muted)" }}>
                  {" "}
                  fact.
                </span>
              </div>
            </div>
            <span
              className="text-[10px] font-mono font-bold uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}
            >
              Emitidas pendientes
            </span>
          </div>

          <div
            className="p-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-w-0"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--text-primary)",
            }}
          >
            <div className="flex flex-col gap-2 min-w-0">
              <span
                className="text-[10px] font-mono font-black uppercase tracking-widest flex items-center gap-2"
                style={{ color: "var(--text-muted)" }}
              >
                <CreditCard size={14} /> Por pagar
              </span>
              <div
                className="text-4xl font-mono font-black whitespace-nowrap tabular-nums"
                style={{ color: "var(--text-primary)" }}
              >
                {val(resumen.pendientesPago)}
                <span className="text-lg" style={{ color: "var(--text-muted)" }}>
                  {" "}
                  fact.
                </span>
              </div>
            </div>
            <span
              className="text-[10px] font-mono font-bold uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}
            >
              Recibidas pendientes
            </span>
          </div>

          {/* Tarjeta invertida: texto/fondo intercambiados para funcionar en todos los temas */}
          <div
            className="p-6 flex items-center gap-6 min-w-0"
            style={{
              background: "var(--text-primary)",
              border: "1px solid var(--text-primary)",
              color: "var(--bg-surface)",
            }}
          >
            <div className="text-5xl font-mono font-black shrink-0 tabular-nums">{val(resumen.vencidas)}</div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                <AlertOctagon size={12} /> Vencidas
              </span>
              <span className="text-[11px] font-mono uppercase tracking-wider opacity-70 whitespace-nowrap tabular-nums truncate">
                {loading || errorCarga ? "--" : fmt(resumen.montoVencido)}
              </span>
            </div>
          </div>
        </div>

        {/* ── ROW 3: Módulos del Sistema ── */}
        <div className="grid grid-cols-1 @6xl:grid-cols-3 gap-6 items-start">
          {/* Main Modules (Left Column) */}
          <div className="@6xl:col-span-2 grid grid-cols-1 @xl:grid-cols-2 gap-6 min-w-0">
            <PremiumModuleCard
              title="Ingresos y Cobranza"
              icon={<DollarSign size={22} />}
              themeColor="blue"
              links={[
                { label: "Facturación", href: "/dashboard/finanzas/facturacion", icon: <FileText size={18} />, badge: "Registro y DTE" },
                { label: "Cuentas por Cobrar", href: "/dashboard/finanzas/cxc", icon: <DollarSign size={18} />, badge: "Gestión" },
                { label: "Notas de Crédito / Débito", href: "/dashboard/finanzas/notas", icon: <FileMinus2 size={18} />, badge: "DTE 61 · 56" },
              ]}
            />

            <PremiumModuleCard
              title="Egresos y Obligaciones"
              icon={<CreditCard size={22} />}
              themeColor="orange"
              links={[
                { label: "Cuentas por Pagar", href: "/dashboard/finanzas/cxp", icon: <CreditCard size={18} />, badge: "Ley 21.131" },
                { label: "Tributario / F29", href: "/dashboard/finanzas/tributario", icon: <Building2 size={18} />, badge: "DL 825 · IVA" },
                { label: "Libros de Compras y Ventas", href: "/dashboard/finanzas/libros", icon: <BookOpen size={18} />, badge: "SII" },
              ]}
            />

            <PremiumModuleCard
              title="Planificación Financiera"
              icon={<PieChart size={22} />}
              themeColor="green"
              links={[
                { label: "Presupuestos", href: "/dashboard/finanzas/presupuestos", icon: <PieChart size={18} />, badge: "Control" },
                { label: "Flujo de Caja", href: "/dashboard/finanzas/flujo-caja", icon: <LineChart size={18} />, badge: "Proyección" },
              ]}
            />

            <PremiumModuleCard
              title="Tesorería Bancaria"
              icon={<Wallet size={22} />}
              themeColor="gray"
              links={[
                { label: "Tesorería", href: "/dashboard/finanzas/tesoreria", icon: <Wallet size={18} />, badge: "Conciliación" },
              ]}
            />
          </div>

          {/* Alerts Panel (Right Column) */}
          <div
            className="@6xl:col-span-1 overflow-hidden min-w-0"
            style={{
              border: "1px solid var(--text-primary)",
              background: "var(--bg-surface)",
            }}
          >
            <FinanzasAlertsPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
