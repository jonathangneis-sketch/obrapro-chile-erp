"use client";

/**
 * Reportes de Gasto de Abastecimiento.
 *
 * Toda la agregación (por categoría, por proveedor, por mes) vive en
 * `@/lib/domain/abastecimiento/reportesAbastecimiento` — esta pantalla solo
 * arma el filtro (fecha + estado), le pasa las Órdenes de Compra ya cargadas
 * por `useOrdenesCompra` y presenta el resultado. Ver ese módulo para el
 * detalle de qué campos reales de `OrdenCompra`/`ItemOC` se usan y por qué
 * (en particular: por qué "categoría de material" sale del prefijo de
 * `recursoCodigo`, y por qué el desglose por categoría es neto mientras el
 * resto incluye IVA).
 *
 * Si el rango filtrado no tiene ninguna OC, la pantalla lo dice explícitamente
 * en vez de mostrar gráficos vacíos con ceros que parecen datos.
 */

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  Download,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useOrdenesCompra } from "@/hooks/useOrdenesCompra";
import {
  construirReporteAbastecimiento,
  filtrarOrdenesParaReporte,
  particionarPorMoneda,
} from "@/lib/domain/abastecimiento/reportesAbastecimiento";
import {
  ESTADO_OC_COLOR,
  ESTADO_OC_LABELS,
  type EstadoOC,
} from "@/types/abastecimiento";
import {
  EngineeringCard,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { BackLink } from "@/components/kernel/BackLink";
import { formatCLP, formatCLPCompacto } from "@/lib/utils/formatoMoneda";
import { aFechaLocal, aInicioDeDia, fechaISOChile, fechaISOLocal } from "@/lib/utils/fechaChile";

const TODOS_LOS_ESTADOS = Object.keys(ESTADO_OC_LABELS) as EstadoOC[];

// Por defecto solo cuentan las OC que representan gasto real (aprobadas en
// adelante). Incluir borradores, pendientes de aprobación y anuladas inflaba
// "Gasto real" con dinero que nunca se comprometió; el usuario puede activarlas
// con los filtros si quiere ver el pipeline completo.
const ESTADOS_GASTO_REAL: EstadoOC[] = [
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
  "RECEPCIONADA",
];

// Paleta fija para las barras de recharts — coherente con el resto del
// módulo (mismo criterio que `COLOR_ESTADO` en el hub): recharts necesita un
// valor de color resuelto como `fill`, no una clase Tailwind ni depende de
// leer `var(--*)` de forma confiable dentro del SVG.
const COLOR_CATEGORIA = [
  "var(--primary)", "var(--status-info)", "var(--status-success)", "var(--accent)", "var(--status-info)",
  "var(--status-warning)", "var(--status-error)", "var(--text-muted)",
];
const COLOR_MES = "var(--status-info)";

const fmtCLP = formatCLP;

/** "2026-08-05" (input type=date) → Date local a medianoche. `null` si vacío o inválido. */
function parseFechaInput(v: string): Date | null {
  if (!v) return null;
  return aFechaLocal(v) ? aInicioDeDia(v) : null;
}

const inputSt: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: "10px",
  border: "1px solid var(--border-default)",
  background: "var(--bg-elevated)",
  color: "var(--text-primary)",
  fontSize: "13px",
  fontWeight: 600,
  maxWidth: "100%",
};

export default function ReportesAbastecimientoPage() {
  const { ordenes, loading, error } = useOrdenesCompra();

  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [estadosSeleccionados, setEstadosSeleccionados] = useState<Set<EstadoOC>>(
    () => new Set(ESTADOS_GASTO_REAL),
  );

  const toggleEstado = (estado: EstadoOC) => {
    setEstadosSeleccionados((prev) => {
      const next = new Set(prev);
      if (next.has(estado)) next.delete(estado);
      else next.add(estado);
      return next;
    });
  };

  // Ningún estado seleccionado significa, para el usuario, "no quiero ver
  // nada" — no "todos" (que es lo que significaría un arreglo vacío para
  // `filtrarOrdenesParaReporte`). Se resuelve acá, antes de llamar al motor,
  // para no forzar esa ambigüedad dentro de la función pura.
  const ordenesEnRango = useMemo(() => {
    if (estadosSeleccionados.size === 0) return [];
    return filtrarOrdenesParaReporte(ordenes, {
      desde: parseFechaInput(desde),
      hasta: parseFechaInput(hasta),
      estados: Array.from(estadosSeleccionados),
    });
  }, [ordenes, desde, hasta, estadosSeleccionados]);

  const { clp: ordenesReportables, otras: ordenesOtraMoneda } = useMemo(
    () => particionarPorMoneda(ordenesEnRango),
    [ordenesEnRango],
  );

  const reporte = useMemo(
    () => construirReporteAbastecimiento(ordenesReportables),
    [ordenesReportables],
  );

  const sinDatos = !loading && ordenesEnRango.length === 0;
  const proveedoresTop = reporte.porProveedor.slice(0, 10);

  const handleExportarCSV = () => {
    if (ordenesReportables.length === 0) {
      toast.info("No hay Órdenes de Compra en el rango filtrado para exportar.");
      return;
    }
    const bloque = (titulo: string, encabezados: string[], filas: (string | number)[][]) => [
      [titulo],
      encabezados,
      ...filas,
      [],
    ];

    const filasCategoria = reporte.porCategoria.map((c) => [
      c.categoria,
      String(c.monto),
      String(c.cantidadItems),
      String(c.cantidadOC),
    ]);
    const filasProveedor = reporte.porProveedor.map((p) => [
      p.proveedorNombre,
      String(p.monto),
      String(p.cantidadOC),
      String(p.ticketPromedio),
    ]);
    const filasMes = reporte.porMes.map((m) => [m.label, String(m.monto), String(m.cantidadOC)]);
    const filasDetalle = [...ordenesReportables]
      .sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime())
      .map((oc) => [
        oc.numero,
        oc.proveedorNombre,
        ESTADO_OC_LABELS[oc.estado],
        fechaISOLocal(oc.creadoEn),
        String(oc.total),
      ]);

    const cuerpo = [
      ...bloque("GASTO POR CATEGORÍA (neto, sin IVA)", ["Categoría", "Monto", "Ítems", "OC"], filasCategoria),
      ...bloque("GASTO POR PROVEEDOR (con IVA)", ["Proveedor", "Monto", "Cant. OC", "Ticket Promedio"], filasProveedor),
      ...bloque("EVOLUCIÓN MENSUAL (con IVA)", ["Mes", "Monto", "Cant. OC"], filasMes),
      ...bloque("DETALLE DE ÓRDENES DE COMPRA INCLUIDAS", ["N° OC", "Proveedor", "Estado", "Fecha", "Total"], filasDetalle),
    ];

    const csv = cuerpo
      .map((fila) => fila.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"))
      .join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reporte_abastecimiento_${fechaISOChile()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="px-4 pt-4 pb-24 @xl:px-8 @xl:pt-8"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "32px",
      }}
    >
      <BackLink href="/dashboard/abastecimiento" label="Volver a Abastecimiento" />

      {/* Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "16px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "12px",
                background: "color-mix(in srgb, var(--primary) 10%, transparent)",
                border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <BarChart3 size={20} color="var(--accent)" />
            </div>
            <h1
              style={{
                fontSize: "24px",
                fontWeight: 900,
                color: "var(--text-primary)",
                letterSpacing: "-0.02em",
                margin: 0,
              }}
            >
              Reportes de Gasto
            </h1>
          </div>
          <p
            style={{
              fontSize: "13px",
              color: "var(--text-secondary)",
              paddingLeft: "52px",
              margin: 0,
              maxWidth: "760px",
            }}
          >
            Gasto real en Órdenes de Compra: por categoría de material, por
            proveedor y en el tiempo. Calculado en vivo desde las OC de la
            organización, sin datos simulados.
          </p>
        </div>
        <button
          onClick={handleExportarCSV}
          disabled={ordenesReportables.length === 0}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
            fontSize: "13px",
            fontWeight: 700,
            borderRadius: "12px",
            cursor: ordenesReportables.length === 0 ? "not-allowed" : "pointer",
            opacity: ordenesReportables.length === 0 ? 0.5 : 1,
          }}
        >
          <Download size={16} /> Exportar CSV
        </button>
      </div>

      {/* Filtros */}
      <EngineeringCard title="Filtros" subtitle="Rango de fecha y estados de OC a incluir" variant="navy">
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <Calendar size={14} color="var(--text-muted)" />
              <label style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-secondary)" }}>
                Desde
              </label>
              <input
                type="date"
                value={desde}
                onChange={(e) => setDesde(e.target.value)}
                style={inputSt}
              />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <label style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-secondary)" }}>
                Hasta
              </label>
              <input
                type="date"
                value={hasta}
                onChange={(e) => setHasta(e.target.value)}
                style={inputSt}
              />
            </div>
            {(desde || hasta) && (
              <button
                onClick={() => {
                  setDesde("");
                  setHasta("");
                }}
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "var(--accent)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Limpiar fechas
              </button>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-secondary)" }}>
              Estados:
            </span>
            {TODOS_LOS_ESTADOS.map((estado) => {
              const activo = estadosSeleccionados.has(estado);
              const color = ESTADO_OC_COLOR[estado] || "var(--text-muted)";
              return (
                <button
                  key={estado}
                  onClick={() => toggleEstado(estado)}
                  style={{
                    padding: "5px 12px",
                    borderRadius: "999px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                    border: `1px solid ${color}`,
                    color: activo ? color : "var(--text-muted)",
                    background: activo
                      ? `color-mix(in srgb, ${color} 15%, transparent)`
                      : "var(--bg-subtle)",
                    opacity: activo ? 1 : 0.6,
                  }}
                >
                  {ESTADO_OC_LABELS[estado]}
                </button>
              );
            })}
          </div>
        </div>
      </EngineeringCard>

      {error && (
        <div
          style={{
            padding: "16px",
            borderRadius: "14px",
            background: "color-mix(in srgb, var(--status-error) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--status-error) 28%, transparent)",
            color: "var(--text-primary)",
            fontSize: "13px",
          }}
        >
          Error cargando Órdenes de Compra: {error}
        </div>
      )}

      {/* Aviso de honestidad multi-moneda */}
      {!loading && ordenesOtraMoneda.length > 0 && (
        <div
          style={{
            display: "flex",
            gap: "12px",
            padding: "14px 18px",
            borderRadius: "14px",
            background: "color-mix(in srgb, var(--primary) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--primary) 28%, transparent)",
          }}
        >
          <AlertTriangle size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: "1px" }} />
          <p style={{ margin: 0, fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
            {ordenesOtraMoneda.length} OC del rango filtrado están en USD o UF y{" "}
            <strong>no se incluyen en los totales</strong> de esta pantalla: sumarlas junto
            al CLP sin una tasa de conversión real inflaría o desinflaría la cifra de forma
            arbitraria.
          </p>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 @xl:grid-cols-2 @6xl:grid-cols-4 gap-4">
        <TelemetryCard
          label="Gasto Total (CLP)"
          value={loading ? "…" : fmtCLP(reporte.montoTotal)}
          icon={Wallet}
          color="navy"
        />
        <TelemetryCard
          label="Órdenes de Compra"
          value={loading ? "…" : reporte.totalOrdenes.toString()}
          icon={ShoppingCart}
          color="orange"
        />
        <TelemetryCard
          label="Ticket Promedio"
          value={loading ? "…" : fmtCLP(reporte.ticketPromedio)}
          icon={TrendingUp}
          color="cyan"
        />
        <TelemetryCard
          label="Proveedores con OC"
          value={loading ? "…" : reporte.porProveedor.length.toString()}
          icon={Users}
          color="red"
        />
      </div>

      {sinDatos ? (
        <EngineeringCard title="Sin datos" variant="navy">
          <p style={{ margin: 0, padding: "32px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
            No hay Órdenes de Compra que coincidan con el rango de fechas y los
            estados seleccionados. Ajusta los filtros para ver el reporte.
          </p>
        </EngineeringCard>
      ) : (
        <>
          {/* Evolución mensual */}
          <EngineeringCard
            title="Evolución Mensual de Gasto"
            subtitle="Monto total de OC creadas por mes (con IVA)"
            variant="navy"
          >
            <div style={{ height: "280px", padding: "8px" }}>
              {loading ? (
                <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                  Cargando…
                </div>
              ) : reporte.porMes.length === 0 ? (
                <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                  Sin OC en CLP dentro del rango para graficar la evolución mensual.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reporte.porMes} margin={{ top: 5, right: 12, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={72}
                      tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                      tickFormatter={(v: number) => formatCLPCompacto(v)}
                    />
                    <Tooltip
                      formatter={(value) => [fmtCLP(Number(value)), "Gasto"]}
                      contentStyle={{ borderRadius: "12px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-modal)", background: "var(--bg-surface)", color: "var(--text-primary)" }}
                    />
                    <Bar dataKey="monto" radius={[6, 6, 0, 0]} fill={COLOR_MES} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </EngineeringCard>

          <div className="grid grid-cols-1 @5xl:grid-cols-2 gap-6 [&>*]:min-w-0">
            {/* Gasto por categoría */}
            <EngineeringCard
              title="Gasto por Categoría de Material"
              subtitle="Suma neta de ítems de OC (sin IVA), agrupados por prefijo de código de recurso"
              variant="orange"
            >
              <div style={{ height: "300px", padding: "8px" }}>
                {loading ? (
                  <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                    Cargando…
                  </div>
                ) : reporte.porCategoria.length === 0 ? (
                  <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                    Sin ítems de OC en CLP dentro del rango.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={reporte.porCategoria}
                      layout="vertical"
                      margin={{ top: 5, right: 24, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border-subtle)" />
                      <XAxis
                        type="number"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                        tickFormatter={(v: number) => formatCLPCompacto(v)}
                      />
                      <YAxis
                        type="category"
                        dataKey="categoria"
                        axisLine={false}
                        tickLine={false}
                        width={110}
                        tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      />
                      <Tooltip
                        formatter={(value) => [fmtCLP(Number(value)), "Gasto neto"]}
                        contentStyle={{ borderRadius: "12px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-modal)", background: "var(--bg-surface)", color: "var(--text-primary)" }}
                      />
                      <Bar dataKey="monto" radius={[0, 6, 6, 0]}>
                        {reporte.porCategoria.map((c, i) => (
                          <Cell key={c.categoria} fill={COLOR_CATEGORIA[i % COLOR_CATEGORIA.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </EngineeringCard>

            {/* Top proveedores */}
            <EngineeringCard
              title="Top Proveedores por Monto"
              subtitle="Monto total de OC (con IVA)"
              variant="navy"
            >
              {loading ? (
                <p style={{ margin: 0, padding: "32px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                  Cargando…
                </p>
              ) : proveedoresTop.length === 0 ? (
                <p style={{ margin: 0, padding: "32px 0", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>
                  Sin proveedores con OC en CLP dentro del rango.
                </p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <div className="overflow-x-auto">
                    <table style={{ width: "100%", minWidth: 480, borderCollapse: "collapse", textAlign: "left" }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--border-default)" }}>
                          {["Proveedor", "OC", "Monto", "Ticket Prom."].map((h) => (
                            <th
                              key={h}
                              style={{
                                padding: "8px 12px",
                                fontSize: "10px",
                                textTransform: "uppercase",
                                letterSpacing: "0.1em",
                                color: "var(--text-muted)",
                                fontWeight: 700,
                                textAlign: h === "Proveedor" ? "left" : "right",
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {proveedoresTop.map((p) => (
                          <tr key={p.proveedorId} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                            <td style={{ padding: "10px 12px", fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>
                              {p.proveedorNombre}
                            </td>
                            <td style={{ padding: "10px 12px", fontSize: "13px", textAlign: "right", color: "var(--text-secondary)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                              {p.cantidadOC}
                            </td>
                            <td style={{ padding: "10px 12px", fontSize: "13px", fontFamily: "monospace", fontWeight: 700, textAlign: "right", color: "var(--text-primary)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                              {fmtCLP(p.monto)}
                            </td>
                            <td style={{ padding: "10px 12px", fontSize: "13px", fontFamily: "monospace", textAlign: "right", color: "var(--text-muted)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                              {fmtCLP(p.ticketPromedio)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </EngineeringCard>
          </div>
        </>
      )}
    </div>
  );
}
