"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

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
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BKpi } from "@/components/b2b";

const fmt = (n: number) => formatCLPCanonical(n);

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
    // Sin tipo no se sabe si se cobra o se paga: Facturación la muestra como "Sin tipo".
    if (f.estado !== "Pendiente" || !f.tipo) continue;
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
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState(false);

  const orgId = sesion?.organizationId;
  const claveCarga = !authLoading && !isAnonymous && orgId ? orgId : null;
  const loading = authLoading || (claveCarga !== null && cargadoPara !== claveCarga);

  useEffect(() => {
    if (!claveCarga) return;
    let cancelado = false;
    finanzasApplicationService
      .listarFacturas(claveCarga)
      .then((docs) => {
        if (!cancelado) {
          setErrorCarga(false);
          setResumen(calcularResumen(docs));
        }
      })
      .catch((e: unknown) => {
        console.error("[FinanzasHub]", e);
        if (!cancelado) setErrorCarga(true);
      })
      .finally(() => {
        if (!cancelado) setCargadoPara(claveCarga);
      });
    return () => {
      cancelado = true;
    };
  }, [claveCarga]);

  const val = (n: number) => (loading || errorCarga ? "--" : String(n));

  return (
    <div
      className="flex flex-col p-4 @md:p-6 @5xl:p-8 min-h-full"
      style={{ background: "var(--bg-surface)" }}
    >
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <EncabezadoPagina
          seccion="Finanzas"
          titulo="Dirección de finanzas"
          descripcion="Facturación, cuentas por cobrar y pagar, notas de crédito y débito, libros de compras y ventas, presupuestos, flujo de caja y consolidación tributaria en una sola vista."
        />

        {/* ── ROW 2: Métricas (datos reales de facturación) ── */}
        {errorCarga && (
          <p
            role="alert"
            className="text-[12px] px-4 py-2"
            style={{
              color: "var(--status-error)",
              border: "1px solid var(--status-error)",
              background: "var(--bg-elevated)",
            }}
          >
            No se pudo cargar el resumen de facturación. Recarga la página o
            revisa tu conexión.
          </p>
        )}
        <div className="grid grid-cols-2 @3xl:grid-cols-3 gap-3 @xl:gap-4">
          <B2BKpi
            className="min-w-0"
            etiqueta="Por cobrar"
            icono={Receipt}
            valor={val(resumen.pendientesCobro)}
            unidad="fact."
            nota="Emitidas pendientes"
          />
          <B2BKpi
            className="min-w-0"
            etiqueta="Por pagar"
            icono={CreditCard}
            valor={val(resumen.pendientesPago)}
            unidad="fact."
            nota="Recibidas pendientes"
          />
          <B2BKpi
            className="col-span-2 min-w-0 @3xl:col-span-1"
            etiqueta="Vencidas"
            icono={AlertOctagon}
            valor={val(resumen.vencidas)}
            nota={loading || errorCarga ? "--" : fmt(resumen.montoVencido)}
            alerta={!loading && !errorCarga && resumen.vencidas > 0}
          />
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
                {
                  label: "Facturación",
                  href: "/dashboard/finanzas/facturacion",
                  icon: <FileText size={18} />,
                  badge: "Registro y DTE",
                },
                {
                  label: "Cuentas por Cobrar",
                  href: "/dashboard/finanzas/cxc",
                  icon: <DollarSign size={18} />,
                  badge: "Gestión",
                },
                {
                  label: "Notas de Crédito / Débito",
                  href: "/dashboard/finanzas/notas",
                  icon: <FileMinus2 size={18} />,
                  badge: "DTE 61 · 56",
                },
              ]}
            />

            <PremiumModuleCard
              title="Egresos y Obligaciones"
              icon={<CreditCard size={22} />}
              themeColor="orange"
              links={[
                {
                  label: "Cuentas por Pagar",
                  href: "/dashboard/finanzas/cxp",
                  icon: <CreditCard size={18} />,
                  badge: "Ley 21.131",
                },
                {
                  label: "Tributario / F29",
                  href: "/dashboard/finanzas/tributario",
                  icon: <Building2 size={18} />,
                  badge: "DL 825 · IVA",
                },
                {
                  label: "Libros de Compras y Ventas",
                  href: "/dashboard/finanzas/libros",
                  icon: <BookOpen size={18} />,
                  badge: "SII",
                },
              ]}
            />

            <PremiumModuleCard
              title="Planificación Financiera"
              icon={<PieChart size={22} />}
              themeColor="green"
              links={[
                {
                  label: "Presupuestos",
                  href: "/dashboard/finanzas/presupuestos",
                  icon: <PieChart size={18} />,
                  badge: "Control",
                },
                {
                  label: "Flujo de Caja",
                  href: "/dashboard/finanzas/flujo-caja",
                  icon: <LineChart size={18} />,
                  badge: "Proyección",
                },
              ]}
            />

            <PremiumModuleCard
              title="Tesorería Bancaria"
              icon={<Wallet size={22} />}
              themeColor="gray"
              links={[
                {
                  label: "Tesorería",
                  href: "/dashboard/finanzas/tesoreria",
                  icon: <Wallet size={18} />,
                  badge: "Conciliación",
                },
              ]}
            />
          </div>

          {/* Alerts Panel (Right Column) */}
          <div
            className="@6xl:col-span-1 overflow-hidden min-w-0"
            style={{
              border: "1px solid var(--border-default)",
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
