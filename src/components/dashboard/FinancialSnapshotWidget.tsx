"use client";

/**
 * SNAPSHOT FINANCIERO DEL MES — panel principal.
 *
 * ⚠ CORREGIDO (sep-2026). Este componente traía las tres cifras escritas a
 * mano dentro del propio archivo:
 *
 *     const metrics = {
 *       cxc: 145000000,   // Cuentas por Cobrar
 *       cxp: 85000000,    // Cuentas por Pagar
 *       flujo: 60000000,  // Flujo Proyectado
 *     };
 *
 * Sin props, sin consulta y sin `organizationId`: cualquier empresa que
 * abriera ObraPro veía exactamente los mismos 145 millones por cobrar. Y como
 * el widget de Cuentas por Cobrar que va JUSTO DEBAJO sí lee datos reales, el
 * panel se contradecía a sí mismo en la misma pantalla: arriba $145.000.000,
 * abajo $0.
 *
 * Ahora consume `useFinanzasDashboard()`, el mismo hook que alimenta a ese
 * widget de abajo. Que ambos salgan de una sola fuente no es un detalle de
 * implementación: es lo que impide que vuelvan a mostrar cifras distintas del
 * mismo concepto.
 *
 * Nota sobre "Flujo Proyectado": es la diferencia entre lo que está por
 * cobrarse y lo que está por pagarse. No es una proyección de caja con fechas
 * — para eso haría falta el calendario de vencimientos de ambos lados.
 */

import { DollarSign, TrendingDown, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";
import { useFinanzasDashboard } from "@/hooks/useFinanzasDashboard";

const formatCurrency = (val: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(val);

interface TarjetaProps {
  etiqueta: string;
  valor: number;
  detalle?: string;
  cargando: boolean;
  icono: React.ElementType;
  clases: { fondo: string; texto: string; valor: string; icono: string };
}

function Tarjeta({ etiqueta, valor, detalle, cargando, icono: Icono, clases }: TarjetaProps) {
  return (
    <div
      className={`${clases.fondo} p-4 rounded-xl flex flex-col gap-2 relative overflow-hidden group`}
    >
      <div className="absolute right-[-10px] bottom-[-10px] opacity-10 group-hover:scale-110 transition-transform">
        <Icono size={60} className={clases.icono} />
      </div>
      <span
        className={`text-[11px] font-bold uppercase tracking-wider z-10 ${clases.texto}`}
      >
        {etiqueta}
      </span>
      {cargando ? (
        <span className="h-8 w-32 rounded bg-[var(--border-subtle)] animate-pulse z-10" />
      ) : (
        <span className={`text-2xl lg:text-3xl font-black z-10 ${clases.valor}`}>
          {formatCurrency(valor)}
        </span>
      )}
      {!cargando && detalle && (
        <span className={`text-[10px] font-medium z-10 opacity-70 ${clases.texto}`}>
          {detalle}
        </span>
      )}
    </div>
  );
}

export function FinancialSnapshotWidget() {
  const {
    pendienteCobro,
    pendientePago,
    facturasPendientesCount,
    facturasVencidasCount,
    facturasPorPagarCount,
    loading,
  } = useFinanzasDashboard();

  const flujo = pendienteCobro - pendientePago;

  const detalleCobro = facturasVencidasCount > 0
    ? `${facturasPendientesCount} pendiente(s) · ${facturasVencidasCount} vencida(s)`
    : `${facturasPendientesCount} factura(s) pendiente(s)`;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.3 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-5 col-span-1 md:col-span-2 lg:col-span-3 flex flex-col justify-between"
    >
      <div className="flex items-center gap-2 mb-6">
        <DollarSign className="text-[var(--status-success)]" size={18} />
        <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-[0.14em]">
          Snapshot Financiero del Mes
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Tarjeta
          etiqueta="Cuentas por Cobrar"
          valor={pendienteCobro}
          detalle={detalleCobro}
          cargando={loading}
          icono={TrendingUp}
          clases={{
            fondo: "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]",
            texto: "text-[var(--status-success)]",
            valor: "text-[var(--status-success)]",
            icono: "text-[var(--status-success)]",
          }}
        />

        <Tarjeta
          etiqueta="Cuentas por Pagar"
          valor={pendientePago}
          detalle={`${facturasPorPagarCount} factura(s) por pagar`}
          cargando={loading}
          icono={TrendingDown}
          clases={{
            fondo: "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]",
            texto: "text-[var(--status-error)]",
            valor: "text-[var(--status-error)]",
            icono: "text-[var(--status-error)]",
          }}
        />

        <Tarjeta
          etiqueta="Flujo Proyectado"
          valor={flujo}
          detalle="Por cobrar menos por pagar"
          cargando={loading}
          icono={DollarSign}
          clases={{
            fondo: "bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]",
            texto: "text-[var(--status-info)]",
            valor: flujo < 0
              ? "text-[var(--status-error)]"
              : "text-[var(--status-info)]",
            icono: "text-[var(--status-info)]",
          }}
        />
      </div>
    </motion.div>
  );
}
