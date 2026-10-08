"use client";

/**
 * COMPROBANTE DE COTIZACIONES PAGADAS POR OBRA (gap "cotizaciones pagadas",
 * fase de cierre ago-2026)
 *
 * `resumenCotizacionesPorObra` (`cotizacionesPagadas.ts`) existía desde que
 * se construyó el motor de cotizaciones pero sin ningún consumidor en la
 * UI. Esta página es ese consumidor: cuánto se pagó en AFP/Salud/AFC (cargo
 * trabajador) y SIS/Mutual/AFC/CCAF (cargo empleador) por cada obra y
 * periodo, desde liquidaciones REALES — no un cálculo teórico.
 *
 * Hermana de `costos-por-obra`: ambas leen liquidaciones reales (no el Cost
 * Ledger). Esta suma un RANGO de periodos usando el snapshot `costoEmpleador`
 * (marca "incompleto" si falta); `costos-por-obra` muestra UN periodo con el
 * criterio del archivo Previred (recalcula el cargo empleador si falta).
 *
 * Toda la orquestación vive en `useCotizacionesPorObra` (repository →
 * función pura de dominio → hook); acá solo se presenta.
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Building2,
  AlertTriangle,
  Info,
  Loader2,
  RefreshCw,
  ShieldOff,
  FileDown,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useEmpresaDocumento } from "@/hooks/useEmpresaDocumento";
import { usePermissions } from "@/hooks/usePermissions";
import { useCotizacionesPorObra } from "@/hooks/useCotizacionesPorObra";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal } from "@/lib/utils/fechaChile";

/**
 * Periodo "YYYY-MM" de hace `mesesAtras` meses respecto de hoy, en hora LOCAL
 * (con `toISOString` el último día del mes por la noche en Chile caía en el
 * mes siguiente, y `setMonth` desde el día 31 saltaba un mes de más).
 */
function periodoHaceMeses(mesesAtras: number): string {
  const hoy = new Date();
  return fechaISOLocal(new Date(hoy.getFullYear(), hoy.getMonth() - mesesAtras, 1)).slice(0, 7);
}

const fmt = (n: number) => formatCLP(n);

export default function CotizacionesPorObraPage() {
  const { sesion } = useAuth();
  /** Membrete con el logo de la empresa para el PDF exportado. */
  const empresaDoc = useEmpresaDocumento();
  const { canAccess } = usePermissions();
  const organizationId = sesion?.organizationId;
  const puedeVer = canAccess("rrhh");

  const [periodoDesde, setPeriodoDesde] = useState(() => periodoHaceMeses(0));
  const [periodoHasta, setPeriodoHasta] = useState(() => periodoHaceMeses(0));
  const [exportando, setExportando] = useState(false);
  const { filas, loading, error, topeAlcanzado, limiteListado, cargar } = useCotizacionesPorObra();

  useEffect(() => {
    if (organizationId && puedeVer) void cargar(organizationId, periodoDesde, periodoHasta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId, puedeVer]);

  const totales = useMemo(
    () =>
      filas.reduce(
        (acc, f) => ({
          trabajador: acc.trabajador + f.totalTrabajador,
          empleador: acc.empleador + f.totalEmpleador,
          general: acc.general + f.totalGeneral,
        }),
        { trabajador: 0, empleador: 0, general: 0 },
      ),
    [filas],
  );

  const hayIncompletas = filas.some((f) => f.costoEmpleadorIncompleto);

  const handleExportarPDF = async () => {
    setExportando(true);
    try {
      const [{ ReporteTablaPdf }, { descargarPdf, numeroDocumentoSimple }, { periodoEnPalabras }, { empresaDocumentoDesdeOrganizacion }] =
        await Promise.all([
          import("@/lib/pdf/documentos/ReporteTablaPdf"),
          import("@/lib/pdf/descargarPdf"),
          import("@/lib/pdf/marca/tokens"),
          import("@/lib/pdf/marca/empresaDocumento"),
        ]);
      await descargarPdf(
        React.createElement(ReporteTablaPdf, {
          empresa: empresaDoc ?? empresaDocumentoDesdeOrganizacion(null),
          tipo: "Leyes sociales por obra",
          titulo: "Cotizaciones previsionales por obra",
          subtitulo: `${periodoEnPalabras(periodoDesde)} a ${periodoEnPalabras(periodoHasta)}`,
          numero: numeroDocumentoSimple("REP"),
          indicadores: [
            { etiqueta: "Cotización trabajador", valor: fmt(totales.trabajador) },
            { etiqueta: "Cotización empleador", valor: fmt(totales.empleador) },
            { etiqueta: "Total", valor: fmt(totales.general) },
          ],
          columnas: [
            { titulo: "Obra", ancho: 2.4 },
            { titulo: "RUT obra", ancho: 1.1 },
            { titulo: "Período", ancho: 1.1 },
            { titulo: "Trab.", ancho: 0.6, alinear: "right", mono: true },
            { titulo: "Trabajador", alinear: "right", mono: true },
            { titulo: "Empleador", alinear: "right", mono: true },
            { titulo: "Total", alinear: "right", mono: true },
          ],
          filas: filas.map((f) => [
            f.obraNombre,
            f.rutObra ?? "—",
            periodoEnPalabras(f.periodo),
            String(f.cantidadTrabajadores),
            fmt(f.totalTrabajador),
            f.costoEmpleadorIncompleto ? `${fmt(f.totalEmpleador)}*` : fmt(f.totalEmpleador),
            fmt(f.totalGeneral),
          ]),
          pie: ["Total", "", "", "", fmt(totales.trabajador), fmt(totales.empleador), fmt(totales.general)],
          notas: [
            "Montos según las liquidaciones emitidas. El pago efectivo de cada período se acredita con el comprobante de pago de Previred.",
            ...(hayIncompletas ? ["* Costo empleador incompleto: hay liquidaciones antiguas sin desglose del aporte del empleador."] : []),
          ],
        }),
        `cotizaciones-por-obra-${periodoDesde}_${periodoHasta}.pdf`,
      );
    } catch (e) {
      console.error("[Cotizaciones por obra] Error exportando PDF:", e);
      toast.error("No se pudo exportar el PDF. Inténtalo de nuevo.");
    } finally {
      setExportando(false);
    }
  };

  if (!organizationId) {
    return (
      <div className="flex items-center justify-center py-24 px-4">
        <div className="rounded-2xl p-10 max-w-md text-center" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
          <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Sesión sin organización resuelta. Vuelve a iniciar sesión.
          </p>
        </div>
      </div>
    );
  }

  if (!puedeVer) {
    return (
      <div className="flex items-center justify-center py-24 px-4">
        <div className="rounded-2xl p-10 max-w-md text-center flex flex-col items-center gap-3" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
          <ShieldOff size={28} style={{ color: "var(--text-muted)" }} />
          <p className="text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>No tienes acceso a este reporte</p>
          <p className="text-[11.5px]" style={{ color: "var(--text-secondary)" }}>
            Las cotizaciones pagadas por obra requieren permisos de RRHH.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "transparent" }}>

      <div className="max-w-[1400px] mx-auto px-4 @md:px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] mb-1.5" style={{ color: "var(--text-muted)" }}>
              Recursos Humanos — Remuneraciones
            </p>
            <h1 className="flex items-center gap-3 break-words">
              <ShieldCheck size={26} className="shrink-0" aria-hidden />
              <span className="min-w-0">Cotizaciones Previsionales Pagadas por Obra</span>
            </h1>
            <p className="text-[11.5px] mt-1" style={{ color: "var(--text-secondary)" }}>
              AFP, Salud y AFC efectivamente enterados (trabajador + empleador) por obra y periodo, desde liquidaciones reales.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Desde
              <input
                type="month"
                value={periodoDesde}
                onChange={(e) => setPeriodoDesde(e.target.value)}
                className="rounded-lg py-1.5 px-3 text-xs"
                style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
              />
            </label>
            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Hasta
              <input
                type="month"
                value={periodoHasta}
                onChange={(e) => setPeriodoHasta(e.target.value)}
                className="rounded-lg py-1.5 px-3 text-xs"
                style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
              />
            </label>
            <button
              onClick={() => void cargar(organizationId, periodoDesde, periodoHasta)}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-bold transition-all disabled:opacity-50"
              style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              Actualizar
            </button>
            <button
              onClick={handleExportarPDF}
              disabled={loading || exportando || filas.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-bold transition-all disabled:opacity-50"
              style={{ background: "var(--primary)", color: "var(--text-inverse)" }}
            >
              {exportando ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
              Exportar PDF
            </button>
          </div>
        </div>

        {/* Honestidad sobre fuente y cobertura */}
        <div
          className="flex items-start gap-3 rounded-xl px-4 py-3"
          style={{
            background: "color-mix(in srgb, var(--status-warning) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--status-warning) 25%, transparent)",
          }}
        >
          <Info size={14} className="mt-0.5 shrink-0" style={{ color: "var(--status-warning)" }} />
          <div className="text-[10.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            <strong style={{ color: "var(--text-primary)" }}>Fuente: liquidaciones emitidas, no el Cost Ledger.</strong>{" "}
            Este comprobante suma las cotizaciones de liquidaciones con estado &quot;emitida&quot; o &quot;pagada&quot;
            (nunca borrador) dentro del rango elegido. El cargo empleador (SIS/Mutual/AFC/CCAF) solo existe en
            liquidaciones emitidas después de que ese campo se agregó al motor — filas marcadas &quot;incompleto&quot; abajo
            tienen ese cargo subestimado, no cero real. Para ver el desglose de un solo período por obra (con el mismo
            criterio del archivo Previred, que recalcula el cargo empleador cuando la liquidación no lo trae), usa{" "}
            <Link href="/dashboard/rrhh/costos-por-obra" style={{ color: "var(--primary)" }}>Costos por Obra</Link>.
            {topeAlcanzado && (
              <>
                {" "}
                <strong style={{ color: "var(--status-warning)" }}>
                  Al menos un período alcanzó el tope de {limiteListado} liquidaciones por consulta — ese mes puede
                  estar incompleto.
                </strong>
              </>
            )}
          </div>
        </div>

        {error && (
          <div
            className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-[11px]"
            style={{
              background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--status-error) 25%, transparent)",
              color: "var(--status-error)",
            }}
          >
            <AlertTriangle size={14} className="shrink-0" /> {error}
          </div>
        )}

        {hayIncompletas && (
          <div
            className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-[11px]"
            style={{
              background: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--status-warning) 25%, transparent)",
              color: "var(--status-warning)",
            }}
          >
            <AlertTriangle size={14} className="shrink-0" /> Al menos una obra tiene liquidaciones sin cargo empleador registrado — su columna &quot;Cotiz. empleador&quot; está subestimada.
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-1 @xl:grid-cols-3 gap-3">
          <div className="rounded-xl p-3.5" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}>
            <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] mb-1.5" style={{ color: "var(--text-muted)" }}>Cotización trabajador</p>
            <p className="font-mono text-lg font-semibold tabular-nums truncate" style={{ color: "var(--text-primary)" }}>{loading ? "—" : fmt(totales.trabajador)}</p>
          </div>
          <div className="rounded-xl p-3.5" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}>
            <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] mb-1.5" style={{ color: "var(--text-muted)" }}>Cotización empleador</p>
            <p className="font-mono text-lg font-semibold tabular-nums truncate" style={{ color: "var(--text-primary)" }}>{loading ? "—" : fmt(totales.empleador)}</p>
          </div>
          <div className="rounded-xl p-3.5" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}>
            <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] mb-1.5" style={{ color: "var(--text-muted)" }}>Total enterado</p>
            <p className="font-mono text-lg font-semibold tabular-nums truncate" style={{ color: "var(--primary)" }}>{loading ? "—" : fmt(totales.general)}</p>
          </div>
        </div>

        {/* Tabla */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
            <h2 className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
              <Building2 size={14} /> Cotizaciones por obra y periodo
            </h2>
            <span className="text-[9.5px]" style={{ color: "var(--text-muted)" }}>Orden: periodo más reciente primero</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 size={22} className="animate-spin" style={{ color: "var(--primary)" }} />
            </div>
          ) : error ? (
            <div className="px-6 py-16 text-center">
              <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
                No se pudo calcular el resumen. Usa «Actualizar» para reintentar.
              </p>
            </div>
          ) : filas.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <ShieldCheck size={26} className="mx-auto mb-3" style={{ color: "var(--text-muted)" }} />
              <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
                No hay liquidaciones emitidas en el rango {periodoDesde} — {periodoHasta}.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[760px] text-left border-collapse">
                <thead>
                  <tr>
                    {["Obra", "Periodo", "Trabajadores", "Cotiz. trabajador", "Cotiz. empleador", "Total"].map((h) => (
                      <th
                        key={h}
                        className="px-3 py-2.5 align-bottom text-[9.5px] font-bold uppercase tracking-wider"
                        style={{ background: "var(--bg-elevated)", borderBottom: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f, i) => (
                    <motion.tr
                      key={`${f.proyectoId ?? "sin-obra"}::${f.periodo}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: i * 0.03 }}
                      style={{ borderTop: "1px solid var(--border-subtle)" }}
                    >
                      <td className="px-3 py-3 align-top">
                        <div className="text-[12px] font-semibold" style={{ color: "var(--text-primary)" }}>{f.obraNombre}</div>
                        {f.rutObra && (
                          <div className="text-[9.5px] mt-0.5 font-mono" style={{ color: "var(--text-muted)" }}>RUT obra: {f.rutObra}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 align-top font-mono text-[11.5px]" style={{ color: "var(--text-secondary)" }}>{f.periodo}</td>
                      <td className="px-3 py-3 align-top font-mono text-[11.5px]" style={{ color: "var(--text-secondary)" }}>{f.cantidadTrabajadores}</td>
                      <td className="px-3 py-3 align-top font-mono text-[12px] font-bold" style={{ color: "var(--text-primary)" }}>{fmt(f.totalTrabajador)}</td>
                      <td className="px-3 py-3 align-top font-mono text-[12px]" style={{ color: "var(--text-primary)" }}>
                        {fmt(f.totalEmpleador)}
                        {f.costoEmpleadorIncompleto && (
                          <span className="inline-flex items-center gap-1 ml-2 text-[9.5px] font-bold" style={{ color: "var(--status-warning)" }}>
                            <AlertTriangle size={10} /> incompleto
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 align-top font-mono text-[12.5px] font-bold" style={{ color: "var(--primary)" }}>{fmt(f.totalGeneral)}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="text-[9.5px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Fuente: <code>resumenCotizacionesPorObra</code> (dominio) sobre liquidaciones emitidas de la organización.
          &quot;Cotiz. trabajador&quot; = AFP + Salud + AFC descontados del líquido. &quot;Cotiz. empleador&quot; = SIS + Mutual +
          AFC empleador + CCAF cuando la liquidación registra `costoEmpleador`.
        </p>
      </div>
    </div>
  );
}
