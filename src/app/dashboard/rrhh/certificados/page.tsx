"use client";

import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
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
  Loader2,
  Calendar,
  Search,
  Printer,
  ShieldCheck,
  X,
} from "lucide-react";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import { empresaDocumentoDesdeOrganizacion, type EmpresaDocumento } from "@/lib/pdf/marca/empresaDocumento";
import { B2BPanel } from "@/components/b2b/B2BPanel";

const TIPO_CONTRATO: Record<string, string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo fijo",
  por_faena: "Por obra o faena",
  subcontrato: "Subcontrato",
};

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
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const orgId = sesion?.organizationId;
  const claveCarga = orgId ? `${orgId}:${reintento}` : null;
  const loading = claveCarga === null ? true : cargadoPara !== claveCarga;
  /** Membrete del certificado (razón social, RUT, representante y logo de la empresa). */
  const [empresaDoc, setEmpresaDoc] = useState<EmpresaDocumento | null>(null);
  const [search, setSearch] = useState("");
  const [generating, setGenerating] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoCertificado>("antiguedad");

  // Certificado de Cotizaciones: fila expandida con el rango de periodos.
  const [trabajadorExpandidoId, setTrabajadorExpandidoId] = useState<string | null>(null);
  const [periodoDesde, setPeriodoDesde] = useState(() => periodoHaceMeses(11));
  const [periodoHasta, setPeriodoHasta] = useState(() => periodoHaceMeses(0));

  useEffect(() => {
    if (!claveCarga || !orgId) return;
    let cancelado = false;
    Promise.all([
      rrhhDocumentosApplicationService.listTrabajadoresActivos(orgId),
      organizacionRepository.getPerfil(orgId).catch(() => null),
    ])
      .then(([lista, perfil]) => {
        if (cancelado) return;
        setErrorCarga(null);
        setTrabajadores(lista);
        setEmpresaDoc(empresaDocumentoDesdeOrganizacion(perfil as Record<string, unknown> | null));
      })
      .catch((err) => {
        console.error("[Certificados] Error cargando trabajadores:", err);
        if (!cancelado) setErrorCarga("No se pudo cargar la lista de trabajadores.");
      })
      .finally(() => {
        if (!cancelado) setCargadoPara(claveCarga);
      });
    return () => {
      cancelado = true;
    };
  }, [claveCarga, orgId]);

  const filtered = trabajadores.filter((t) => {
    const q = search.toLowerCase();
    return (
      nombreCompleto(t).toLowerCase().includes(q) ||
      t.rut?.toLowerCase().includes(q)
    );
  });

  /**
   * Certificado de Antigüedad Laboral en PDF, con el membrete y el logo de la
   * empresa (componentes ObraPro, `lib/pdf/documentos/CertificadosRrhhPdf`).
   * El trabajador lo presenta ante terceros (bancos, arriendos): el texto es
   * el mínimo veraz, sin datos que la empresa no pueda acreditar. react-pdf
   * se carga recién al generar (import diferido).
   */
  const handleGenerarAntiguedad = async (t: Trabajador) => {
    setGenerating(t.id);
    try {
      const [{ CertificadoAntiguedadPdf }, { descargarPdf, numeroDocumentoSimple }] = await Promise.all([
        import("@/lib/pdf/documentos/CertificadosRrhhPdf"),
        import("@/lib/pdf/descargarPdf"),
      ]);
      await descargarPdf(
        React.createElement(CertificadoAntiguedadPdf, {
          empresa: empresaDoc ?? empresaDocumentoDesdeOrganizacion(null),
          numero: numeroDocumentoSimple("CERT"),
          trabajador: {
            nombre: nombreCompleto(t),
            rut: t.rut ?? "—",
            cargo: cargoLabel(t.cargoId),
            tipoContrato: TIPO_CONTRATO[t.tipoContrato] ?? (t.tipoContrato ?? "—").replace(/_/g, " "),
            fechaIngreso: fechaCL(t.fechaIngreso),
            antiguedad: antiguedadTexto(t.fechaIngreso),
          },
        }),
        `certificado-antiguedad-${t.rut ?? t.id}.pdf`,
      );
    } catch (error) {
      console.error("Error generando certificado de antigüedad:", error);
      toast.error("No se pudo generar el certificado de antigüedad. Inténtalo de nuevo.");
    } finally {
      setGenerating(null);
    }
  };

  /**
   * Certificado de Cotizaciones Previsionales en PDF — lo exige un subsidio
   * habitacional (DS49/DS01). Suma las liquidaciones EMITIDAS del trabajador
   * en el rango (`resumenCotizacionesTrabajador`), nunca un cálculo teórico
   * con las tasas de hoy. Informa lo DESCONTADO: el pago efectivo lo acreditan
   * las instituciones (ver nota en CertificadosRrhhPdf).
   */
  const handleGenerarCotizaciones = async (t: Trabajador) => {
    if (!sesion?.organizationId) return;
    if (periodoDesde > periodoHasta) {
      toast.error("El periodo 'desde' no puede ser posterior al periodo 'hasta'.");
      return;
    }
    setGenerating(t.id);
    try {
      const liquidaciones = await hrRepo.listLiquidacionesPorTrabajador(sesion.organizationId, t.id);
      const resumen = resumenCotizacionesTrabajador(liquidaciones, periodoDesde, periodoHasta);

      if (resumen.cantidadPeriodos === 0) {
        // Nunca se imprime un certificado en blanco como si acreditara algo.
        toast.error(
          `${nombreCompleto(t)} no tiene liquidaciones emitidas entre ${periodoDesde} y ${periodoHasta}. No se generó el certificado.`,
        );
        return;
      }

      const [{ CertificadoCotizacionesPdf }, { descargarPdf, numeroDocumentoSimple }] = await Promise.all([
        import("@/lib/pdf/documentos/CertificadosRrhhPdf"),
        import("@/lib/pdf/descargarPdf"),
      ]);
      await descargarPdf(
        React.createElement(CertificadoCotizacionesPdf, {
          empresa: empresaDoc ?? empresaDocumentoDesdeOrganizacion(null),
          numero: numeroDocumentoSimple("CERT"),
          trabajador: { nombre: nombreCompleto(t), rut: t.rut ?? "—", cargo: cargoLabel(t.cargoId) },
          resumen,
          periodoDesde,
          periodoHasta,
        }),
        `certificado-cotizaciones-${t.rut ?? t.id}-${periodoDesde}_${periodoHasta}.pdf`,
      );
    } catch (error) {
      console.error("Error generando certificado de cotizaciones:", error);
      toast.error("No se pudo generar el certificado. Inténtalo de nuevo.");
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">

      <div className="max-w-6xl mx-auto px-4 @md:px-6 pt-8">
        <EncabezadoPagina icono={Award} titulo="Certificados" descripcion="Emisión de certificados laborales y previsionales para trabajadores activos." />

        {/* Selector de tipo de certificado */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <button
            onClick={() => { setTipo("antiguedad"); setTrabajadorExpandidoId(null); }}
            className={`flex items-center gap-2 text-caption font-bold px-4 py-2 rounded-lg border transition-colors ${
              tipo === "antiguedad"
                ? "bg-[var(--status-error)] text-[var(--bg-surface)] border-[var(--status-error)]"
                : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            }`}
          >
            <Award size={13} /> Antigüedad Laboral
          </button>
          <button
            onClick={() => { setTipo("cotizaciones"); setTrabajadorExpandidoId(null); }}
            className={`flex items-center gap-2 text-caption font-bold px-4 py-2 rounded-lg border transition-colors ${
              tipo === "cotizaciones"
                ? "bg-[var(--status-error)] text-[var(--bg-surface)] border-[var(--status-error)]"
                : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
            }`}
          >
            <ShieldCheck size={13} /> Cotizaciones Previsionales
          </button>
        </div>

        {tipo === "cotizaciones" && (
          <p className="text-caption text-[var(--text-secondary)] mb-6 max-w-2xl">
            Acredita cotizaciones AFP, Salud y AFC efectivamente pagadas en un rango de periodos — el documento que
            piden los subsidios habitacionales DS49/DS01. Se calcula desde las liquidaciones REALMENTE emitidas, no
            desde tasas teóricas: elige el trabajador, ajusta el rango de periodos y genera el PDF.
          </p>
        )}

        <div className="relative mb-6 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input aria-label="Buscar trabajador..."
            type="text"
            placeholder="Buscar trabajador..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-9 pr-4 text-cuerpo placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 size={24} className="animate-spin text-[var(--text-muted)]" /></div>
        ) : errorCarga ? (
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-cuerpo font-semibold">
            {errorCarga}
            <button
              onClick={() => setReintento((n) => n + 1)}
              className="px-4 py-2 rounded-lg border border-[var(--status-error)] text-caption font-bold hover:bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)]"
            >
              Reintentar
            </button>
          </div>
        ) : (
          <B2BPanel className="overflow-x-auto">
           <div className="@4xl:min-w-[720px]">
            <div className="hidden @4xl:grid @4xl:grid-cols-12 gap-4 px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/60 text-caption font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <div className="col-span-4">Trabajador</div>
              <div className="col-span-2">RUT</div>
              <div className="col-span-2">Cargo</div>
              <div className="col-span-2">Antigüedad</div>
              <div className="col-span-2 text-right">Acción</div>
            </div>
            {filtered.length === 0 ? (
              <div className="text-center py-16 text-[var(--text-secondary)] text-cuerpo">{trabajadores.length === 0 ? "No hay trabajadores activos." : "Ningún trabajador coincide con la búsqueda."}</div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((t) => (
                  <div key={t.id}>
                    <div className="flex flex-col items-start gap-2 @4xl:grid @4xl:grid-cols-12 @4xl:items-center @4xl:gap-4 px-4 py-4 hover:bg-[var(--bg-elevated)] transition-colors">
                      <div className="col-span-4 flex items-center gap-4 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] flex items-center justify-center text-caption font-black shrink-0">
                          {inicial(t)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-cuerpo font-semibold text-[var(--text-primary)] break-words">{nombreCompleto(t)}</p>
                          <p className="text-caption text-[var(--text-muted)]">Ingreso: {fechaCL(t.fechaIngreso)}</p>
                        </div>
                      </div>
                      <div className="col-span-2 text-caption font-mono text-[var(--text-secondary)]">{t.rut ?? "—"}</div>
                      <div className="col-span-2 text-caption text-[var(--text-secondary)]">{cargoLabel(t.cargoId)}</div>
                      <div className="col-span-2 flex items-center gap-2 text-caption text-[var(--text-secondary)]">
                        <Calendar size={11} className="text-[var(--text-muted)]" />
                        {antiguedadTexto(t.fechaIngreso)}
                      </div>
                      <div className="col-span-2 flex justify-end">
                        {tipo === "antiguedad" ? (
                          <button
                            onClick={() => handleGenerarAntiguedad(t)}
                            disabled={generating === t.id}
                            className="flex items-center gap-2 text-caption font-bold px-4 py-2 rounded-md border border-[var(--border-default)] hover:bg-[var(--status-error)] hover:text-[var(--bg-surface)] hover:border-[var(--status-error)] transition-colors text-[var(--text-secondary)] disabled:opacity-50"
                          >
                            {generating === t.id ? <Loader2 size={11} className="animate-spin" /> : <Printer size={11} />}
                            Generar PDF
                          </button>
                        ) : (
                          <button
                            onClick={() => setTrabajadorExpandidoId(trabajadorExpandidoId === t.id ? null : t.id)}
                            className="flex items-center gap-2 text-caption font-bold px-4 py-2 rounded-md border border-[var(--border-default)] hover:bg-[var(--status-error)] hover:text-[var(--bg-surface)] hover:border-[var(--status-error)] transition-colors text-[var(--text-secondary)]"
                          >
                            {trabajadorExpandidoId === t.id ? <X size={11} /> : <ShieldCheck size={11} />}
                            {trabajadorExpandidoId === t.id ? "Cerrar" : "Elegir periodo"}
                          </button>
                        )}
                      </div>
                    </div>

                    {tipo === "cotizaciones" && trabajadorExpandidoId === t.id && (
                      <div className="px-4 pb-4 pt-1 bg-[var(--bg-base)]/40 flex flex-wrap items-end gap-4">
                        <label className="flex flex-col gap-2 text-caption font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Desde
                          <input
                            type="month"
                            value={periodoDesde}
                            onChange={(e) => setPeriodoDesde(e.target.value)}
                            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 px-4 text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                          />
                        </label>
                        <label className="flex flex-col gap-2 text-caption font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Hasta
                          <input
                            type="month"
                            value={periodoHasta}
                            onChange={(e) => setPeriodoHasta(e.target.value)}
                            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 px-4 text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                          />
                        </label>
                        <button
                          onClick={() => handleGenerarCotizaciones(t)}
                          disabled={generating === t.id}
                          className="flex items-center gap-2 text-caption font-bold px-4 py-2 rounded-lg bg-[var(--status-error)] text-[var(--bg-surface)] hover:brightness-110 transition-colors disabled:opacity-50"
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
          </B2BPanel>
        )}
      </div>
    </div>
  );
}
