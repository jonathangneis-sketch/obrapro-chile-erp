"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { resumenCotizacionesTrabajador } from "@/lib/domain/hr/cotizacionesPagadas";
import type { Trabajador } from "@/types/rrhh";
import {
  nombreCompleto,
  inicial,
  cargoLabel,
  antiguedadTexto,
  fechaCL,
} from "@/lib/shared/trabajador";
import {
  Award,
  ChevronRight,
  Loader2,
  Calendar,
  Search,
  Printer,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";

const hrRepo = new HRRepository();

/**
 * Periodo "YYYY-MM" de hace `mesesAtras` meses respecto de hoy.
 *
 * Se arma desde año y mes (día 1) y se formatea en hora local: `setMonth` sobre
 * el día 31 desborda (31 de octubre menos un mes = "1 de octubre") y
 * `toISOString()` da el mes siguiente desde las ~20:00 del último día del mes.
 */
function periodoHaceMeses(mesesAtras: number): string {
  const hoy = new Date();
  return fechaISOLocal(new Date(hoy.getFullYear(), hoy.getMonth() - mesesAtras, 1)).slice(0, 7);
}

type TipoCertificado = "antiguedad" | "cotizaciones";

export default function CertificadosPage() {
  const { sesion } = useAuth();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  /** Membrete del certificado: quién certifica (razón social y RUT de la empresa). */
  const [empresa, setEmpresa] = useState<{ nombre: string; rut: string } | null>(null);
  const [search, setSearch] = useState("");
  const [generating, setGenerating] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoCertificado>("antiguedad");

  // Certificado de Cotizaciones: fila expandida con el rango de periodos.
  const [trabajadorExpandidoId, setTrabajadorExpandidoId] = useState<string | null>(null);
  const [periodoDesde, setPeriodoDesde] = useState(() => periodoHaceMeses(11));
  const [periodoHasta, setPeriodoHasta] = useState(() => periodoHaceMeses(0));

  useEffect(() => {
    if (!sesion?.organizationId) return;
    let cancelado = false;
    setErrorCarga(null);
    Promise.all([
      rrhhDocumentosApplicationService.listTrabajadoresActivos(sesion.organizationId),
      organizacionRepository.getPerfil(sesion.organizationId).catch(() => null),
    ])
      .then(([lista, perfil]) => {
        if (cancelado) return;
        setTrabajadores(lista);
        const p = perfil as { razonSocial?: string; nombre?: string; rut?: string } | null;
        setEmpresa(p ? { nombre: p.razonSocial || p.nombre || "", rut: p.rut || "" } : null);
      })
      .catch((err) => {
        console.error("[Certificados] Error cargando trabajadores:", err);
        if (!cancelado) setErrorCarga("No se pudo cargar la lista de trabajadores.");
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [sesion, reintento]);

  /** Línea de identificación del empleador que certifica; vacía si la ficha no tiene datos. */
  const identificacionEmpresa = () =>
    empresa?.nombre ? `${empresa.nombre}${empresa.rut ? `, RUT ${empresa.rut}` : ""}` : "";

  const filtered = trabajadores.filter((t) => {
    const q = search.toLowerCase();
    return (
      nombreCompleto(t).toLowerCase().includes(q) ||
      t.rut?.toLowerCase().includes(q)
    );
  });

  /**
   * Genera el Certificado de Antigüedad Laboral en PDF.
   *
   * Documento del Art. 67 del Código del Trabajo: el trabajador puede exigirlo
   * y lo presenta ante terceros (bancos, arriendos), así que el texto debe ser
   * el mínimo veraz y no incluir datos que la empresa no pueda acreditar.
   * jsPDF se carga con import diferido para no penalizar el bundle inicial
   * (mismo patrón que `rrhh/liquidaciones/page.tsx`).
   */
  const handleGenerarAntiguedad = async (t: Trabajador) => {
    setGenerating(t.id);
    try {
      const { default: JsPDF } = await import("jspdf");
      const doc = new JsPDF({ unit: "mm", format: "letter" });
      const lm = 25;
      let y = 30;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text("CERTIFICADO DE ANTIGÜEDAD LABORAL", 108, y, { align: "center" });

      y += 18;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      const emp = identificacionEmpresa();
      const cuerpo =
        `Quien suscribe, en representación de ${emp || "la empresa"}, certifica que ${nombreCompleto(t)}, cédula de identidad ` +
        `N° ${t.rut ?? "—"}, se desempeña en esta empresa en el cargo de ` +
        `${cargoLabel(t.cargoId)}, bajo contrato ${(t.tipoContrato ?? "—").replace(/_/g, " ")}, ` +
        `desde el ${fechaCL(t.fechaIngreso)}, acumulando a la fecha una antigüedad de ` +
        `${antiguedadTexto(t.fechaIngreso)}.`;
      doc.text(doc.splitTextToSize(cuerpo, 160), lm, y);

      y += 40;
      // CORRECCIÓN 2026-08-13: antes decía "conforme al Art. 67 del Código del
      // Trabajo". El Art. 67 regula el FERIADO ANUAL, no la emisión de
      // certificados laborales — era una cita normativa incorrecta impresa en
      // un documento que el trabajador presenta ante terceros. Se elimina la
      // referencia en vez de sustituirla: la antigüedad se certifica como
      // declaración del empleador, sin un artículo específico que invocar.
      doc.text(
        doc.splitTextToSize(
          "Se extiende el presente certificado a solicitud del interesado, para los " +
            "fines que estime convenientes.",
          160,
        ),
        lm,
        y,
      );

      y += 40;
      doc.setFontSize(10);
      doc.text(`Fecha de emisión: ${formatFechaCL(new Date())}`, lm, y);

      y += 30;
      doc.line(lm, y, lm + 65, y);
      doc.setFontSize(9);
      doc.text("Firma y timbre del empleador", lm, y + 5);

      doc.save(`certificado-antiguedad-${t.rut ?? t.id}.pdf`);
    } catch (error) {
      console.error("Error generando certificado de antigüedad:", error);
      toast.error("No se pudo generar el certificado de antigüedad. Inténtalo de nuevo.");
    } finally {
      setGenerating(null);
    }
  };

  /**
   * Genera el Certificado de Cotizaciones Previsionales en PDF — documento
   * que exige un subsidio habitacional (DS49/DS01) para acreditar cotizaciones
   * AFP/Salud/AFC EFECTIVAMENTE pagadas de un trabajador en un rango de
   * periodos. Trae las liquidaciones reales del trabajador y las agrega con
   * `resumenCotizacionesTrabajador` (`cotizacionesPagadas.ts`) — nunca un
   * cálculo teórico con tasas vigentes hoy, porque cada liquidación es un
   * snapshot histórico de lo que realmente se pagó.
   */
  const handleGenerarCotizaciones = async (t: Trabajador) => {
    if (!sesion?.organizationId) return;
    if (periodoDesde > periodoHasta) {
      toast.error("El periodo 'desde' no puede ser posterior al periodo 'hasta'.");
      return;
    }
    setGenerating(t.id);
    try {
      const liquidaciones = await hrRepo.listLiquidacionesPorTrabajador(
        sesion.organizationId,
        t.id,
      );
      const resumen = resumenCotizacionesTrabajador(liquidaciones, periodoDesde, periodoHasta);

      if (resumen.cantidadPeriodos === 0) {
        // Nunca se imprime un certificado en blanco como si acreditara algo:
        // sin liquidaciones emitidas en el rango, no hay nada que certificar.
        toast.error(
          `${nombreCompleto(t)} no tiene liquidaciones emitidas entre ${periodoDesde} y ${periodoHasta}. No se generó el certificado.`,
        );
        return;
      }

      const { default: JsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");
      const doc = new JsPDF({ unit: "mm", format: "letter" });
      const lm = 20;
      let y = 25;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text("CERTIFICADO DE COTIZACIONES PREVISIONALES", 108, y, { align: "center" });
      y += 6;
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text("Acredita cotizaciones previsionales pagadas — postulación a subsidio habitacional (DS49/DS01)", 108, y, { align: "center" });
      doc.setTextColor(0, 0, 0);

      y += 12;
      doc.setFontSize(10.5);
      const emp = identificacionEmpresa();
      const cuerpo =
        `Quien suscribe, en representación de ${emp || "la empresa"}, certifica que ${nombreCompleto(t)}, cédula de identidad N° ${t.rut ?? "—"}, ` +
        `presenta las siguientes cotizaciones previsionales de AFP, Salud y Seguro de Cesantía ` +
        `EFECTIVAMENTE PAGADAS, correspondientes a liquidaciones de sueldo emitidas entre los periodos ` +
        `${periodoDesde} y ${periodoHasta}:`;
      doc.text(doc.splitTextToSize(cuerpo, 170), lm, y);

      y += 22;

      autoTable(doc, {
        startY: y,
        head: [["Periodo", "AFP", "Monto AFP", "Salud", "Monto Salud", "AFC", "Total"]],
        body: resumen.filas.map((f) => [
          f.periodo,
          f.afpInstitucion,
          f.afpMonto.toLocaleString("es-CL"),
          f.saludInstitucion,
          f.saludMonto.toLocaleString("es-CL"),
          f.afcMonto.toLocaleString("es-CL"),
          f.totalPeriodo.toLocaleString("es-CL"),
        ]),
        foot: [[
          "TOTAL",
          "",
          resumen.totales.afp.toLocaleString("es-CL"),
          "",
          resumen.totales.salud.toLocaleString("es-CL"),
          resumen.totales.afc.toLocaleString("es-CL"),
          resumen.totales.total.toLocaleString("es-CL"),
        ]],
        theme: "grid",
        headStyles: { fillColor: [225, 29, 72], textColor: [255, 255, 255], fontStyle: "bold" },
        footStyles: { fillColor: [244, 244, 245], textColor: [0, 0, 0], fontStyle: "bold" },
        styles: { fontSize: 8.5, font: "helvetica" },
        margin: { left: lm, right: lm },
      });

      // jsPDF-autotable extiende `doc` con `lastAutoTable` en runtime, sin
      // tipar el módulo — se accede vía cast puntual en vez de `any` global.
      const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
      let y2 = finalY + 12;
      doc.setFontSize(9);
      doc.text(
        doc.splitTextToSize(
          `Total de periodos con liquidación emitida en el rango: ${resumen.cantidadPeriodos}. ` +
            "Se extiende el presente certificado a solicitud del interesado, para los fines que estime convenientes.",
          170,
        ),
        lm,
        y2,
      );

      y2 += 20;
      doc.setFontSize(10);
      doc.text(`Fecha de emisión: ${formatFechaCL(new Date())}`, lm, y2);

      y2 += 25;
      doc.line(lm, y2, lm + 65, y2);
      doc.setFontSize(9);
      doc.text("Firma y timbre del empleador", lm, y2 + 5);

      doc.save(`certificado-cotizaciones-${t.rut ?? t.id}-${periodoDesde}_${periodoHasta}.pdf`);
    } catch (error) {
      console.error("Error generando certificado de cotizaciones:", error);
      toast.error("No se pudo generar el certificado. Inténtalo de nuevo.");
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 @md:px-6 min-h-14 py-2 flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Link href="/dashboard/rrhh" className="hover:text-[var(--text-primary)] transition-colors">RRHH</Link>
          <ChevronRight size={14} />
          <span className="text-[var(--text-primary)] font-semibold">Certificados</span>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 @md:px-6 pt-8">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] flex items-center justify-center">
              <Award size={18} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-[var(--text-primary)]">Certificados</h1>
              <p className="text-xs text-[var(--text-secondary)]">Emisión de certificados laborales y previsionales para trabajadores activos.</p>
            </div>
          </div>
        </div>

        {/* Selector de tipo de certificado */}
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <button
            onClick={() => { setTipo("antiguedad"); setTrabajadorExpandidoId(null); }}
            className={`flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg border transition-colors ${
              tipo === "antiguedad"
                ? "bg-[var(--status-error)] text-[var(--bg-surface)] border-[var(--status-error)]"
                : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            }`}
          >
            <Award size={13} /> Antigüedad Laboral
          </button>
          <button
            onClick={() => { setTipo("cotizaciones"); setTrabajadorExpandidoId(null); }}
            className={`flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg border transition-colors ${
              tipo === "cotizaciones"
                ? "bg-[var(--status-error)] text-[var(--bg-surface)] border-[var(--status-error)]"
                : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            }`}
          >
            <ShieldCheck size={13} /> Cotizaciones Previsionales
          </button>
        </div>

        {tipo === "cotizaciones" && (
          <p className="text-[11px] text-[var(--text-secondary)] mb-5 max-w-2xl">
            Acredita cotizaciones AFP, Salud y AFC efectivamente pagadas en un rango de periodos — el documento que
            piden los subsidios habitacionales DS49/DS01. Se calcula desde las liquidaciones REALMENTE emitidas, no
            desde tasas teóricas: elige el trabajador, ajusta el rango de periodos y genera el PDF.
          </p>
        )}

        <div className="relative mb-5 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar trabajador..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-9 pr-4 text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 size={24} className="animate-spin text-[var(--text-muted)]" /></div>
        ) : errorCarga ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-sm font-semibold">
            {errorCarga}
            <button
              onClick={() => { setLoading(true); setReintento((n) => n + 1); }}
              className="px-3 py-1.5 rounded-lg border border-[var(--status-error)] text-xs font-bold hover:bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)]"
            >
              Reintentar
            </button>
          </div>
        ) : (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-x-auto">
           <div className="min-w-[720px]">
            <div className="grid grid-cols-12 gap-4 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/60 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <div className="col-span-4">Trabajador</div>
              <div className="col-span-2">RUT</div>
              <div className="col-span-2">Cargo</div>
              <div className="col-span-2">Antigüedad</div>
              <div className="col-span-2 text-right">Acción</div>
            </div>
            {filtered.length === 0 ? (
              <div className="text-center py-16 text-[var(--text-secondary)] text-sm">{trabajadores.length === 0 ? "No hay trabajadores activos." : "Ningún trabajador coincide con la búsqueda."}</div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((t) => (
                  <div key={t.id}>
                    <div className="grid grid-cols-12 gap-4 px-4 py-3 items-center hover:bg-[var(--bg-elevated)] transition-colors">
                      <div className="col-span-4 flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] flex items-center justify-center text-xs font-black shrink-0">
                          {inicial(t)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] break-words">{nombreCompleto(t)}</p>
                          <p className="text-[10px] text-[var(--text-muted)]">Ingreso: {fechaCL(t.fechaIngreso)}</p>
                        </div>
                      </div>
                      <div className="col-span-2 text-xs font-mono text-[var(--text-secondary)]">{t.rut ?? "—"}</div>
                      <div className="col-span-2 text-xs text-[var(--text-secondary)]">{cargoLabel(t.cargoId)}</div>
                      <div className="col-span-2 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <Calendar size={11} className="text-[var(--text-muted)]" />
                        {antiguedadTexto(t.fechaIngreso)}
                      </div>
                      <div className="col-span-2 flex justify-end">
                        {tipo === "antiguedad" ? (
                          <button
                            onClick={() => handleGenerarAntiguedad(t)}
                            disabled={generating === t.id}
                            className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-md border border-[var(--border-default)] hover:bg-[var(--status-error)] hover:text-[var(--bg-surface)] hover:border-[var(--status-error)] transition-colors text-[var(--text-secondary)] disabled:opacity-50"
                          >
                            {generating === t.id ? <Loader2 size={11} className="animate-spin" /> : <Printer size={11} />}
                            Generar PDF
                          </button>
                        ) : (
                          <button
                            onClick={() => setTrabajadorExpandidoId(trabajadorExpandidoId === t.id ? null : t.id)}
                            className="flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-md border border-[var(--border-default)] hover:bg-[var(--status-error)] hover:text-[var(--bg-surface)] hover:border-[var(--status-error)] transition-colors text-[var(--text-secondary)]"
                          >
                            {trabajadorExpandidoId === t.id ? <X size={11} /> : <ShieldCheck size={11} />}
                            {trabajadorExpandidoId === t.id ? "Cerrar" : "Elegir periodo"}
                          </button>
                        )}
                      </div>
                    </div>

                    {tipo === "cotizaciones" && trabajadorExpandidoId === t.id && (
                      <div className="px-4 pb-4 pt-1 bg-[var(--bg-base)]/40 flex flex-wrap items-end gap-4">
                        <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Desde
                          <input
                            type="month"
                            value={periodoDesde}
                            onChange={(e) => setPeriodoDesde(e.target.value)}
                            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-1.5 px-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Hasta
                          <input
                            type="month"
                            value={periodoHasta}
                            onChange={(e) => setPeriodoHasta(e.target.value)}
                            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-1.5 px-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                          />
                        </label>
                        <button
                          onClick={() => handleGenerarCotizaciones(t)}
                          disabled={generating === t.id}
                          className="flex items-center gap-1.5 text-[11px] font-bold px-4 py-2 rounded-lg bg-[var(--status-error)] text-[var(--bg-surface)] hover:brightness-110 transition-colors disabled:opacity-50"
                        >
                          {generating === t.id ? <Loader2 size={12} className="animate-spin" /> : <Printer size={12} />}
                          Generar certificado
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
           </div>
          </div>
        )}
      </div>
    </div>
  );
}
