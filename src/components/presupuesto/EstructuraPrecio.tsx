"use client";

/**
 * Estructura del precio de un presupuesto:
 *
 *   Costo directo
 *   + Costos indirectos de obra      → Costo de obra
 *   + Gastos generales de la empresa (por grupo)
 *   + Imprevistos + Utilidad         → Precio neto → IVA → Total
 *
 * Con el % de cada línea sobre el costo directo y el factor de venta. La usan
 * el presupuesto maestro y la pantalla de indirectos y gastos generales: la
 * misma lectura en ambas.
 */

import React from "react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { formatCLP } from "@/lib/formato";
import {
  ETIQUETA_GRUPO,
  type CierreFinancieroDetallado,
} from "@/lib/domain/economia";

const pct = (v: number) =>
  `${v.toLocaleString("es-CL", { maximumFractionDigits: 2 })} %`;

function Fila({
  concepto,
  monto,
  pctCD,
  nivel = 0,
  fuerte = false,
}: {
  concepto: string;
  monto: number;
  pctCD?: number;
  nivel?: 0 | 1;
  fuerte?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 py-2 font-mono ${
        nivel === 1 ? "pl-4 text-caption text-[var(--text-secondary)]" : "text-caption"
      } ${fuerte ? "font-bold text-[var(--text-primary)]" : ""}`}
    >
      <span className="min-w-0">{concepto}</span>
      <span className="flex shrink-0 items-baseline gap-4 tabular-nums">
        {pctCD !== undefined && (
          <span className="text-caption text-[var(--text-muted)]">{pct(pctCD)}</span>
        )}
        <span>{formatCLP(monto)}</span>
      </span>
    </div>
  );
}

export function EstructuraPrecio({
  cierre,
  pie,
}: {
  cierre: CierreFinancieroDetallado;
  /** Contenido extra al final del panel (p. ej. un enlace para editar). */
  pie?: React.ReactNode;
}) {
  const cd = cierre.costoDirecto;
  const sobreCD = (m: number) => (cd > 0 ? (m / cd) * 100 : 0);
  const factor = cd > 0 ? cierre.subtotalNeto / cd : 0;
  const desglose = cierre.desglose;
  return (
    <B2BPanel relleno="normal" className="grid gap-2">
      <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
        Estructura del precio
      </p>
      <Fila concepto="Costo directo" monto={cd} fuerte />
      {desglose && (
        <>
          <Fila
            concepto="Costos indirectos de obra"
            monto={cierre.costosIndirectos.monto}
            pctCD={sobreCD(cierre.costosIndirectos.monto)}
          />
          <div className="border-t border-[var(--border-subtle)]">
            <Fila concepto="Costo de obra" monto={cierre.costoObra} fuerte />
          </div>
        </>
      )}
      <Fila
        concepto={desglose ? "Gastos generales de la empresa" : "Gastos generales"}
        monto={cierre.gastosGenerales.monto}
        pctCD={sobreCD(cierre.gastosGenerales.monto)}
      />
      {desglose?.gastosGenerales.grupos.map((g) => (
        <Fila
          key={g.grupo}
          concepto={ETIQUETA_GRUPO[g.grupo]}
          monto={g.total}
          pctCD={g.pctSobreCD}
          nivel={1}
        />
      ))}
      <Fila concepto="Imprevistos" monto={cierre.imprevistos.monto} pctCD={sobreCD(cierre.imprevistos.monto)} />
      <Fila concepto="Utilidad" monto={cierre.utilidad.monto} pctCD={sobreCD(cierre.utilidad.monto)} />
      <div className="mt-2 border-t border-[var(--text-primary)] pt-2">
        <Fila concepto="Precio neto" monto={cierre.subtotalNeto} fuerte />
        <Fila concepto={`IVA ${cierre.ivaPct} %`} monto={cierre.montoIva} />
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-4 bg-[var(--text-primary)] px-4 py-4 font-mono text-[var(--bg-surface)]">
        <span className="text-caption font-bold uppercase tracking-widest">Total</span>
        <span className="text-titulo font-bold tabular-nums">{formatCLP(cierre.totalPresupuesto)}</span>
      </div>
      <p className="mt-2 font-mono text-caption text-[var(--text-muted)]">
        Factor de venta (precio neto ÷ costo directo):{" "}
        <strong className="text-[var(--text-primary)]">
          {factor > 0 ? factor.toLocaleString("es-CL", { maximumFractionDigits: 3 }) : "—"}
        </strong>
      </p>
      {!desglose && cierre.gastosGenerales.monto > 0 && (
        <p className="font-mono text-caption text-[var(--text-muted)]">
          Sin desglose: un {pct(cierre.gastosGenerales.pct)} fijo del costo directo agrupa costos indirectos y gastos
          generales sin distinguirlos.
        </p>
      )}
      {pie}
    </B2BPanel>
  );
}
