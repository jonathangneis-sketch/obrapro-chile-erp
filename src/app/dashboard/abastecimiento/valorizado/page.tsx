"use client";
import { neutralizarFormula } from "@/lib/export/celdaSegura";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

/**
 * Inventario Valorizado — cuánto vale, en pesos, el material que hay hoy en bodega.
 *
 * La pantalla NO calcula nada: delega todo en `valorizarInventario`
 * (src/lib/domain/abastecimiento/costeoInventario.ts), que es el motor de
 * costeo por promedio ponderado móvil. Aquí sólo se presenta el resultado.
 *
 * Decisión de honestidad (la razón de ser de esta vista): el motor distingue
 * entre ítems con costo promedio REAL y ítems valorizados con el precio de la
 * última compra (`precioUnitarioRef`). Esa distinción se muestra de forma
 * explícita —KPI + aviso + marca por línea— porque, en palabras del propio
 * motor, "un inventario valorizado que no distingue entre costo real y
 * estimado es un número que nadie puede firmar". Ocultarlo convertiría esta
 * pantalla en un informe que se ve exacto y no lo es.
 */

import { fechaISOChile } from "@/lib/utils/fechaChile";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Download,
  Layers,
  Package,
  Search,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { useProject } from "@/contexts/ProjectContext";
import { useBodega } from "@/hooks/useBodega";
import {
  valorizarInventario,
  type ItemValorizable,
} from "@/lib/domain/abastecimiento/costeoInventario";
import {
  EngineeringCard,
  StatusBadge,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { BackLink } from "@/components/kernel/BackLink";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

/** Pesos chilenos: sin decimales y con separador de miles local ($1.234.567). */
const fmtCLP = formatCLP;

/** Costo unitario: sí admite decimales (el motor redondea a 2). */
function fmtCosto(n: number): string {
  return `${formatCLPCanonical(n)}`;
}

const TH_BASE: React.CSSProperties = {
  padding: "12px 16px",
  fontSize: "10px",
  textTransform: "uppercase",
  letterSpacing: "0.12em",
  color: "var(--text-muted)",
  fontWeight: 700,
  whiteSpace: "nowrap",
};

export default function InventarioValorizadoPage() {
  const [searchTerm, setSearchTerm] = useState("");

  const { activeProject } = useProject();
  const proyectoId = activeProject?.id ?? "";
  const { items, loading, error } = useBodega(proyectoId);
  // Una lectura fallida no puede verse como «0»: se avisa y los indicadores muestran «—».
  useEffect(() => {
    if (error) toast.error("No se pudo leer la bodega: los indicadores del inventario no son confiables. Recarga para reintentar.");
  }, [error]);
  const sinProyecto = !proyectoId;

  // Mapeo explícito ItemBodega → ItemValorizable. `costoPromedio` se persiste
  // en cada recepción de OC (ver `procesarRecepcionOCAction`), así que los
  // ítems que aún no han recibido ninguna compra desde ago-2026 no lo tienen
  // y caen a `precioUnitarioRef`, quedando marcados como costo estimado.
  const valorizables: ItemValorizable[] = useMemo(
    () =>
      items.map((it) => {
        const ppm = it.costoPromedio;
        return {
          id: it.id,
          nombre: it.nombre,
          categoria: it.categoria,
          unidad: it.unidad,
          stockActual: it.stockActual,
          stockCritico: it.stockCritico,
          costoPromedio: ppm,
          precioUnitarioRef: it.precioUnitarioRef,
        };
      }),
    [items],
  );

  const inventario = useMemo(
    () => valorizarInventario(valorizables),
    [valorizables],
  );

  // El buscador filtra SOLO la tabla de detalle. Los KPIs y el desglose por
  // categoría siguen reflejando el inventario completo: un total que cambia al
  // escribir en un buscador no es un total, es un subtotal disfrazado.
  const lineasFiltradas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const base = [...inventario.lineas].sort(
      (a, b) => b.valorTotal - a.valorTotal,
    );
    if (!q) return base;
    return base.filter(
      (l) =>
        contieneTexto(l.nombre, q) ||
        contieneTexto(l.categoria, q),
    );
  }, [inventario.lineas, searchTerm]);

  const valorMaxCategoria = useMemo(
    () =>
      inventario.valorPorCategoria.reduce(
        (max, c) => Math.max(max, c.valor),
        0,
      ),
    [inventario.valorPorCategoria],
  );

  // CSV con separador ";" y BOM UTF-8: mismo patrón que handleExportarKardex en
  // bodega-central. Excel en configuración regional chilena lo abre directo,
  // sin asistente de importación y sin romper las tildes.
  const handleExportarCSV = () => {
    if (inventario.lineas.length === 0) {
      toast.info("No hay ítems en la bodega de este proyecto para exportar.");
      return;
    }
    const encabezados = [
      "Ítem",
      "Categoría",
      "Unidad",
      "Stock",
      "Costo Unitario",
      "Valor Total",
      "Origen del Costo",
      "Bajo Mínimo",
    ];
    const filas = [...inventario.lineas]
      .sort((a, b) => b.valorTotal - a.valorTotal)
      .map((l) => [
        l.nombre,
        l.categoria,
        l.unidad,
        String(l.stockActual),
        String(l.costoUnitario),
        String(l.valorTotal),
        // La columna que hace auditable el archivo: sin ella, el CSV pierde
        // justamente la distinción que esta pantalla existe para mostrar.
        l.costoEstimado ? "Estimado (última compra)" : "Promedio ponderado",
        l.bajoMinimo ? "Sí" : "No",
      ]);
    const totales = [
      "TOTAL",
      "",
      "",
      "",
      "",
      String(inventario.valorTotal),
      "",
      "",
    ];
    const csv = [encabezados, ...filas, totales]
      .map((fila) =>
        fila.map((v) => `"${String(neutralizarFormula(v)).replace(/"/g, '""')}"`).join(";"),
      )
      .join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventario_valorizado_${proyectoId}_${fechaISOChile()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpi = (valor: string) => (sinProyecto || error ? "—" : loading ? "…" : valor);

  return (
    <div
      className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "32px",
      }}
    >
      <BackLink
        href="/dashboard/abastecimiento"
        label="Volver a Abastecimiento"
      />

      <EncabezadoPagina
        className="mb-0!"
        seccion="Abastecimiento"
        icono={Wallet}
        titulo="Inventario valorizado"
        descripcion="Valor en pesos del material que hay físicamente en la bodega del proyecto activo, calculado con costo promedio ponderado móvil."
        acciones={
          <button
            onClick={handleExportarCSV}
            disabled={sinProyecto}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "8px 16px",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              color: "var(--text-primary)",
              fontSize: "13px",
              fontWeight: 700,
              cursor: sinProyecto ? "not-allowed" : "pointer",
              opacity: sinProyecto ? 0.5 : 1,
            }}
          >
            <Download size={16} aria-hidden /> Exportar CSV
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 @xl:grid-cols-2 @6xl:grid-cols-4 gap-4">
        <TelemetryCard
          label="Valor Total Inventario"
          value={kpi(fmtCLP(inventario.valorTotal))}
          icon={Wallet}
          color="navy"
        />
        <TelemetryCard
          label="Ítems con Stock"
          value={kpi(inventario.itemsConStock.toString())}
          icon={Package}
          color="cyan"
        />
        <TelemetryCard
          label="Ítems Bajo Mínimo"
          value={kpi(inventario.itemsBajoMinimo.toString())}
          icon={AlertTriangle}
          color="red"
        />
        <TelemetryCard
          label="Ítems con Costo Estimado"
          value={kpi(inventario.itemsConCostoEstimado.toString())}
          icon={TrendingUp}
          color="orange"
        />
      </div>

      {/* Advertencia de honestidad: sólo aparece cuando efectivamente hay
          líneas cuyo costo no proviene de un promedio ponderado real. */}
      {!sinProyecto && !loading && inventario.itemsConCostoEstimado > 0 && (
        <div
          style={{
            display: "flex",
            gap: "12px",
            padding: "16px 18px",
            borderRadius: "14px",
            background: "color-mix(in srgb, var(--primary) 8%, transparent)",
            border:
              "1px solid color-mix(in srgb, var(--primary) 28%, transparent)",
          }}
        >
          <AlertTriangle
            aria-hidden
            size={18}
            color="var(--accent)"
            style={{ flexShrink: 0, marginTop: "2px" }}
          />
          <div>
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                fontWeight: 800,
                color: "var(--text-primary)",
              }}
            >
              Este total es parcialmente estimado
            </p>
            <p
              style={{
                margin: "6px 0 0",
                fontSize: "13px",
                color: "var(--text-secondary)",
                lineHeight: 1.6,
              }}
            >
              {inventario.itemsConCostoEstimado} de {inventario.lineas.length}{" "}
              ítems se valorizan con el{" "}
              <strong>precio de la última compra</strong> y no con su costo
              promedio ponderado real, porque todavía no tienen un PPM
              calculado. El precio de la última compra puede diferir mucho de lo
              que efectivamente costó el material que hay en bodega (una compra
              de urgencia pequeña infla todo el stock a ese precio), así que el
              valor total mostrado no debe usarse como cifra contable firmable.
              Las líneas afectadas están marcadas con un asterisco (*).
            </p>
          </div>
        </div>
      )}

      {/* Desglose por categoría — barras proporcionales con divs, sin librería
          de gráficos: son 5-15 categorías y no justifican cargar recharts. */}
      <EngineeringCard
        title="Valor por Categoría"
        subtitle="Dónde está concentrado el capital inmovilizado en bodega"
        variant="navy"
      >
        <div style={{ padding: "16px" }}>
          {sinProyecto ||
          loading ||
          inventario.valorPorCategoria.length === 0 ? (
            <p
              style={{
                margin: 0,
                padding: "32px 0",
                textAlign: "center",
                color: "var(--text-muted)",
                fontSize: "13px",
              }}
            >
              {sinProyecto
                ? "Selecciona un proyecto activo para ver su inventario valorizado."
                : loading
                  ? "Calculando valorización…"
                  : "Bodega sin ítems: no hay nada que valorizar todavía."}
            </p>
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "14px" }}
            >
              {inventario.valorPorCategoria.map((c) => {
                // Proporción respecto de la categoría mayor (no del total):
                // hace legible la comparación cuando una categoría domina.
                const ancho =
                  valorMaxCategoria > 0
                    ? (c.valor / valorMaxCategoria) * 100
                    : 0;
                const share =
                  inventario.valorTotal > 0
                    ? (c.valor / inventario.valorTotal) * 100
                    : 0;
                return (
                  <div key={c.categoria}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "baseline",
                        gap: "12px",
                        marginBottom: "6px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "var(--text-primary)",
                          minWidth: 0,
                          overflowWrap: "anywhere",
                        }}
                      >
                        {c.categoria}
                      </span>
                      <span
                        style={{
                          fontSize: "12px",
                          fontFamily: "monospace",
                          color: "var(--text-secondary)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {fmtCLP(c.valor)}{" "}
                        <span style={{ color: "var(--text-muted)" }}>
                          ({share.toFixed(1)}%)
                        </span>
                      </span>
                    </div>
                    <div
                      style={{
                        height: "8px",
                        borderRadius: "999px",
                        background: "var(--bg-subtle)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(ancho, c.valor > 0 ? 2 : 0)}%`,
                          height: "100%",
                          borderRadius: "999px",
                          background: "var(--accent)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </EngineeringCard>

      {/* Detalle por ítem */}
      <EngineeringCard title="Detalle Valorizado por Ítem" variant="orange">
        <div
          style={{
            padding: "16px",
            borderBottom: "1px solid var(--border-default)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            background: "var(--bg-base)",
          }}
        >
          <div style={{ width: "100%", maxWidth: "384px" }}>
            <InputGroup>
              <div
                style={{
                  paddingLeft: "12px",
                  paddingRight: "8px",
                  display: "flex",
                  alignItems: "center",
                  color: "var(--text-muted)",
                }}
              >
                <Search size={16} aria-hidden />
              </div>
              <InputGroupInput
                placeholder="Buscar ítem o categoría..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent border-none focus:ring-0 text-cuerpo"
              />
            </InputGroup>
          </div>
          <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
            <Layers
              size={12}
              aria-hidden
              style={{ display: "inline", marginRight: 6 }}
            />
            {lineasFiltradas.length} de {inventario.lineas.length} ítems
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div className="overflow-x-auto">
            <table
              style={{
                width: "100%",
                minWidth: 860,
                borderCollapse: "collapse",
                textAlign: "left",
              }}
            >
              <thead>
                <tr
                  style={{
                    background: "var(--bg-elevated)",
                    borderBottom: "1px solid var(--border-default)",
                  }}
                >
                  {[
                    "Ítem",
                    "Categoría",
                    "Unidad",
                    "Stock",
                    "Costo Unitario",
                    "Valor Total",
                    "Estado",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        ...TH_BASE,
                        textAlign:
                          h === "Stock" ||
                          h === "Costo Unitario" ||
                          h === "Valor Total"
                            ? "right"
                            : "left",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(sinProyecto || loading || lineasFiltradas.length === 0) && (
                  <tr>
                    <td
                      colSpan={7}
                      style={{
                        padding: "48px 16px",
                        textAlign: "center",
                        color: "var(--text-muted)",
                        fontSize: "13px",
                      }}
                    >
                      {sinProyecto
                        ? "Selecciona un proyecto activo para ver su inventario valorizado."
                        : loading
                          ? "Calculando valorización…"
                          : inventario.lineas.length === 0
                            ? "Bodega sin ítems. Registra el primer ingreso de material."
                            : "Ningún ítem coincide con la búsqueda."}
                    </td>
                  </tr>
                )}
                {!sinProyecto &&
                  !loading &&
                  lineasFiltradas.map((l) => (
                    <tr
                      key={l.id}
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    >
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "var(--text-primary)",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {l.nombre}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: "13px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {l.categoria}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: "13px",
                          color: "var(--text-muted)",
                        }}
                      >
                        {l.unidad}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: "13px",
                          fontFamily: "monospace",
                          fontWeight: 700,
                          textAlign: "right",
                          color: l.bajoMinimo
                            ? "var(--accent)"
                            : "var(--text-primary)",
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {l.stockActual.toLocaleString("es-CL")}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: "13px",
                          fontFamily: "monospace",
                          textAlign: "right",
                          color: "var(--text-secondary)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {fmtCosto(l.costoUnitario)}
                        {l.costoEstimado && (
                          <span
                            // `title` nativo: tooltip accesible sin dependencias.
                            title="Costo estimado con el precio de la última compra, no con costo promedio ponderado real."
                            style={{
                              color: "var(--accent)",
                              fontWeight: 800,
                              cursor: "help",
                              marginLeft: "2px",
                            }}
                          >
                            *
                          </span>
                        )}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: "13px",
                          fontFamily: "monospace",
                          fontWeight: 700,
                          textAlign: "right",
                          color: "var(--text-primary)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {fmtCLP(l.valorTotal)}
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          {l.bajoMinimo && (
                            <StatusBadge
                              status="Bajo Mínimo"
                              variant="orange"
                            />
                          )}
                          {l.costoEstimado && (
                            <StatusBadge
                              status="Costo Estimado"
                              variant="red"
                            />
                          )}
                          {!l.bajoMinimo && !l.costoEstimado && (
                            <StatusBadge status="Costo Real" variant="green" />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
              {!sinProyecto && !loading && inventario.lineas.length > 0 && (
                <tfoot>
                  <tr style={{ background: "var(--bg-elevated)" }}>
                    <td
                      colSpan={5}
                      style={{
                        padding: "14px 16px",
                        fontSize: "12px",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        letterSpacing: "0.1em",
                        color: "var(--text-secondary)",
                        textAlign: "right",
                      }}
                    >
                      Valor total del inventario
                    </td>
                    <td
                      style={{
                        padding: "14px 16px",
                        fontSize: "14px",
                        fontFamily: "monospace",
                        fontWeight: 900,
                        textAlign: "right",
                        color: "var(--text-primary)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {fmtCLP(inventario.valorTotal)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {!sinProyecto && !loading && inventario.itemsConCostoEstimado > 0 && (
          <div
            style={{
              padding: "12px 16px",
              borderTop: "1px solid var(--border-subtle)",
              fontSize: "12px",
              color: "var(--text-muted)",
            }}
          >
            (*) Costo estimado con el precio de la última compra. No es costo
            promedio ponderado real.
          </div>
        )}
      </EngineeringCard>
    </div>
  );
}
