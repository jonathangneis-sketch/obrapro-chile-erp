"use client";

/**
 * Guías de Despacho — registro de recepciones de material en bodega.
 *
 * Decisión de alcance (importante): en este sistema NO existe una entidad
 * "GuiaDespacho" como documento propio, con su folio, su proveedor y su ciclo
 * de vida. Lo que sí existe es el rastro real de lo que entró a bodega: cada
 * `MovimientoBodega` de tipo ENTRADA, que cuando proviene de una recepción de
 * OC arrastra `ocId`/`ocNumero`, y cuyo campo `observacion` es donde hoy se
 * anota el número de la guía física del proveedor.
 *
 * Esta pantalla presenta exactamente eso y nada más: responde "¿qué llegó,
 * cuándo, contra qué OC y quién lo recibió?". No simula gestión documental de
 * guías (adjuntos, folios validados, conciliación con factura) porque esa
 * funcionalidad no existe, y una pantalla que la aparente haría que alguien
 * confíe en un control que nadie está ejerciendo.
 */

import { fechaISOChile } from "@/lib/utils/fechaChile";
import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDownToLine,
  Download,
  FileWarning,
  Info,
  Search,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { useProject } from "@/contexts/ProjectContext";
import { useBodega } from "@/hooks/useBodega";
import {
  EngineeringCard,
  StatusBadge,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { BackLink } from "@/components/kernel/BackLink";

/** Timestamp de Firestore (o Date) → "dd-mm-aaaa hh:mm". */
function fmtFecha(fecha: unknown): string {
  const d = toDate(fecha);
  if (!d) return "—";
  return d.toLocaleString("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toDate(fecha: unknown): Date | null {
  return (
    (fecha as { toDate?: () => Date })?.toDate?.() ??
    (fecha instanceof Date ? fecha : null)
  );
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

type FiltroOrigen = "todas" | "con-oc" | "sin-oc";

const FILTRO_LABEL: Record<FiltroOrigen, string> = {
  todas: "Todas las recepciones",
  "con-oc": "Con OC (formal)",
  "sin-oc": "Sin OC (ingreso manual)",
};

export default function GuiasDespachoPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [filtro, setFiltro] = useState<FiltroOrigen>("todas");

  const { activeProject } = useProject();
  const proyectoId = activeProject?.id ?? "";
  const { movimientos, loading } = useBodega(proyectoId);
  const sinProyecto = !proyectoId;

  // Universo de la pantalla: sólo entradas. Salidas y ajustes viven en el
  // kardex de Bodega Central; mezclarlos aquí desdibujaría la pregunta que
  // esta vista responde (qué material llegó a la obra).
  const entradas = useMemo(
    () =>
      movimientos
        .filter((m) => m.tipo === "ENTRADA")
        .sort((a, b) => {
          const fa = (a.fecha as { toMillis?: () => number })?.toMillis?.() ?? 0;
          const fb = (b.fecha as { toMillis?: () => number })?.toMillis?.() ?? 0;
          return fb - fa;
        }),
    [movimientos],
  );

  // KPI de control interno. Se calcula sobre TODAS las entradas del proyecto,
  // no sobre las filtradas: si dependiera del rango de fechas o del buscador,
  // dejaría de ser un indicador y pasaría a ser un número manipulable.
  const { conOC, sinOC, pctTrazable } = useMemo(() => {
    const c = entradas.filter((m) => !!m.ocId || !!m.ocNumero).length;
    const s = entradas.length - c;
    return {
      conOC: c,
      sinOC: s,
      pctTrazable: entradas.length > 0 ? (c / entradas.length) * 100 : 0,
    };
  }, [entradas]);

  const entradasFiltradas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    // Los inputs date entregan "AAAA-MM-DD" en hora local; se comparan contra
    // el inicio del día "desde" y el FINAL del día "hasta" para que un rango
    // de un solo día incluya lo recibido ese mismo día.
    const desdeMs = desde ? new Date(`${desde}T00:00:00`).getTime() : null;
    const hastaMs = hasta ? new Date(`${hasta}T23:59:59.999`).getTime() : null;

    return entradas.filter((m) => {
      const tieneOC = !!m.ocId || !!m.ocNumero;
      if (filtro === "con-oc" && !tieneOC) return false;
      if (filtro === "sin-oc" && tieneOC) return false;

      const d = toDate(m.fecha);
      const ms = d ? d.getTime() : null;
      if (desdeMs !== null && (ms === null || ms < desdeMs)) return false;
      if (hastaMs !== null && (ms === null || ms > hastaMs)) return false;

      if (!q) return true;
      return (
        m.itemNombre.toLowerCase().includes(q) ||
        (m.ocNumero ?? "").toLowerCase().includes(q) ||
        (m.observacion ?? "").toLowerCase().includes(q) ||
        (m.responsableNombre ?? "").toLowerCase().includes(q)
      );
    });
  }, [entradas, searchTerm, desde, hasta, filtro]);

  // CSV con separador ";" y BOM UTF-8: mismo patrón que el kardex de
  // bodega-central, para que Excel en configuración regional chilena lo abra
  // directo sin asistente de importación y sin romper las tildes.
  const handleExportarCSV = () => {
    if (entradasFiltradas.length === 0) {
      toast.info("No hay recepciones que exportar con los filtros actuales.");
      return;
    }
    const encabezados = [
      "Fecha",
      "Ítem",
      "Cantidad",
      "Stock Resultante",
      "OC Asociada",
      "Origen",
      "Responsable",
      "Observación (N° guía física)",
    ];
    const filas = entradasFiltradas.map((m) => [
      fmtFecha(m.fecha),
      m.itemNombre,
      String(m.cantidad),
      String(m.stockResultante),
      m.ocNumero ?? "",
      m.ocId || m.ocNumero ? "Recepción con OC" : "Ingreso manual sin OC",
      m.responsableNombre ?? "",
      m.observacion ?? "",
    ]);
    const csv = [encabezados, ...filas]
      .map((fila) => fila.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"))
      .join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `recepciones_${proyectoId}_${fechaISOChile()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpi = (valor: string) => (sinProyecto ? "—" : loading ? "…" : valor);

  const inputFechaStyle: React.CSSProperties = {
    padding: "8px 12px",
    borderRadius: "8px",
    border: "1px solid var(--border-default)",
    background: "var(--bg-base)",
    color: "var(--text-primary)",
    fontSize: "13px",
    maxWidth: "100%",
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
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              marginBottom: "8px",
            }}
          >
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
              <Truck size={20} color="var(--accent)" />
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
              Guías de Despacho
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
            Registro de recepciones de material del proyecto activo: qué llegó,
            cuándo, contra qué orden de compra y quién lo recibió.
          </p>
        </div>
        <button
          onClick={handleExportarCSV}
          disabled={sinProyecto}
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
            cursor: sinProyecto ? "not-allowed" : "pointer",
            opacity: sinProyecto ? 0.5 : 1,
          }}
        >
          <Download size={16} /> Exportar CSV
        </button>
      </div>

      {/* Aviso de alcance: qué es y qué NO es esta pantalla. */}
      <div
        style={{
          display: "flex",
          gap: "12px",
          padding: "14px 18px",
          borderRadius: "14px",
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <Info
          size={18}
          color="var(--text-muted)"
          style={{ flexShrink: 0, marginTop: "2px" }}
        />
        <p
          style={{
            margin: 0,
            fontSize: "13px",
            color: "var(--text-secondary)",
            lineHeight: 1.6,
          }}
        >
          Este registro se construye a partir de los movimientos de entrada de
          bodega, no de un documento de guía almacenado en el sistema. El
          <strong> número de guía física del proveedor</strong> se captura en la
          observación de la recepción; si esa observación viene vacía, el sistema
          no tiene forma de saber con qué guía llegó el material.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 @4xl:grid-cols-4 gap-4">
        <TelemetryCard
          label="Recepciones Registradas"
          value={kpi(entradas.length.toString())}
          icon={ArrowDownToLine}
          color="navy"
        />
        <TelemetryCard
          label="Con OC (Trazables)"
          value={kpi(conOC.toString())}
          icon={ShieldCheck}
          color="cyan"
        />
        <TelemetryCard
          label="Sin OC (Ingreso Manual)"
          value={kpi(sinOC.toString())}
          icon={FileWarning}
          color="orange"
        />
        <TelemetryCard
          label="% Trazable a OC"
          value={kpi(entradas.length === 0 ? "—" : `${pctTrazable.toFixed(0)}%`)}
          icon={AlertTriangle}
          color={pctTrazable < 80 ? "red" : "cyan"}
        />
      </div>

      {/* Lectura del KPI de control interno. Se muestra sólo cuando hay
          entradas sin respaldo: si todo está trazado, no hay nada que advertir. */}
      {!sinProyecto && !loading && sinOC > 0 && (
        <div
          style={{
            display: "flex",
            gap: "12px",
            padding: "16px 18px",
            borderRadius: "14px",
            background: "color-mix(in srgb, var(--primary) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--primary) 28%, transparent)",
          }}
        >
          <AlertTriangle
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
              {sinOC} recepción{sinOC === 1 ? "" : "es"} sin orden de compra
              asociada
            </p>
            <p
              style={{
                margin: "6px 0 0",
                fontSize: "13px",
                color: "var(--text-secondary)",
                lineHeight: 1.6,
              }}
            >
              Sólo el {pctTrazable.toFixed(0)}% de las entradas es trazable a una
              OC. Material que entra a bodega sin respaldo de compra no se puede
              conciliar después con la factura del proveedor ni imputar a un
              presupuesto comprometido: son ingresos que el control de costos no
              ve venir.
            </p>
          </div>
        </div>
      )}

      {/* Registro */}
      <EngineeringCard
        title="Registro de Recepciones"
        subtitle="Ordenado de la recepción más reciente a la más antigua"
        variant="orange"
      >
        {/* Filtros */}
        <div
          style={{
            padding: "16px",
            borderBottom: "1px solid var(--border-default)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "12px",
            background: "var(--bg-base)",
          }}
        >
          <div style={{ flex: "1 1 280px", maxWidth: "384px", minWidth: 0 }}>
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
                <Search size={16} />
              </div>
              <InputGroupInput
                placeholder="Buscar ítem, OC, guía o responsable..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent border-none focus:ring-0 text-sm"
              />
            </InputGroup>
          </div>

          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <label style={{ fontSize: "12px", color: "var(--text-muted)" }}>
              Desde
            </label>
            <input
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              style={inputFechaStyle}
            />
            <label style={{ fontSize: "12px", color: "var(--text-muted)" }}>
              Hasta
            </label>
            <input
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              style={inputFechaStyle}
            />
          </div>

          <select
            value={filtro}
            onChange={(e) => setFiltro(e.target.value as FiltroOrigen)}
            style={inputFechaStyle}
          >
            {(Object.keys(FILTRO_LABEL) as FiltroOrigen[]).map((f) => (
              <option key={f} value={f}>
                {FILTRO_LABEL[f]}
              </option>
            ))}
          </select>

          {(desde || hasta || searchTerm || filtro !== "todas") && (
            <button
              onClick={() => {
                setDesde("");
                setHasta("");
                setSearchTerm("");
                setFiltro("todas");
              }}
              style={{
                padding: "8px 14px",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)",
                borderRadius: "8px",
                color: "var(--text-secondary)",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Limpiar filtros
            </button>
          )}

          <span
            style={{
              fontSize: "12px",
              color: "var(--text-muted)",
              marginLeft: "auto",
            }}
          >
            {entradasFiltradas.length} de {entradas.length} recepciones
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div className="overflow-x-auto">
            <table
              style={{ width: "100%", minWidth: 820, borderCollapse: "collapse", textAlign: "left" }}
            >
              <thead>
                <tr
                  style={{
                    background: "var(--bg-elevated)",
                    borderBottom: "1px solid var(--border-default)",
                  }}
                >
                  {[
                    "Fecha",
                    "Ítem",
                    "Cantidad",
                    "OC Asociada",
                    "Responsable",
                    "Observación / N° Guía",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        ...TH_BASE,
                        textAlign: h === "Cantidad" ? "right" : "left",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(sinProyecto || loading || entradasFiltradas.length === 0) && (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        padding: "48px 16px",
                        textAlign: "center",
                        color: "var(--text-muted)",
                        fontSize: "13px",
                      }}
                    >
                      {sinProyecto
                        ? "Selecciona un proyecto activo para ver sus recepciones de material."
                        : loading
                          ? "Cargando recepciones…"
                          : entradas.length === 0
                            ? "Aún no hay entradas de material registradas en esta bodega."
                            : "Ninguna recepción coincide con los filtros aplicados."}
                    </td>
                  </tr>
                )}
                {!sinProyecto &&
                  !loading &&
                  entradasFiltradas.map((m) => {
                    const tieneOC = !!m.ocId || !!m.ocNumero;
                    return (
                      <tr
                        key={m.id}
                        style={{
                          borderBottom: "1px solid var(--border-subtle)",
                          // Separación visual sin depender del color: las
                          // entradas sin OC llevan además una barra lateral y su
                          // propio badge, para que se distingan en impresión y
                          // para quien no percibe bien el contraste de tinte.
                          background: tieneOC ? "transparent" : "color-mix(in srgb, var(--primary) 5%, transparent)",
                          borderLeft: tieneOC
                            ? "3px solid transparent"
                            : "3px solid var(--accent)",
                        }}
                      >
                        <td
                          style={{
                            padding: "12px 16px",
                            fontSize: "13px",
                            color: "var(--text-secondary)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtFecha(m.fecha)}
                        </td>
                        <td
                          style={{
                            padding: "12px 16px",
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                          }}
                        >
                          {m.itemNombre}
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
                          +{m.cantidad.toLocaleString("es-CL")}
                        </td>
                        <td style={{ padding: "12px 16px", whiteSpace: "nowrap" }}>
                          {tieneOC ? (
                            <span
                              style={{
                                fontSize: "13px",
                                fontFamily: "monospace",
                                fontWeight: 700,
                                color: "var(--text-primary)",
                              }}
                            >
                              {m.ocNumero ?? m.ocId}
                            </span>
                          ) : (
                            <StatusBadge status="Sin OC" variant="orange" />
                          )}
                        </td>
                        <td
                          style={{
                            padding: "12px 16px",
                            fontSize: "13px",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {m.responsableNombre || "—"}
                        </td>
                        <td
                          style={{
                            padding: "12px 16px",
                            fontSize: "13px",
                            color: m.observacion
                              ? "var(--text-secondary)"
                              : "var(--text-muted)",
                            maxWidth: "320px",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {m.observacion || "Sin N° de guía registrado"}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      </EngineeringCard>
    </div>
  );
}
