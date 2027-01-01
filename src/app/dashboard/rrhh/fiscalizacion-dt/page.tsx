"use client";

/**
 * dashboard/rrhh/fiscalizacion-dt/page.tsx
 *
 * Panel de integración con la Dirección del Trabajo (DT).
 * Genera y descarga los archivos legales en el formato que exige Mi DT:
 *
 *  1. Libro de Remuneraciones Electrónico (LRE) — mensual, DT
 *     Referencia: dt.gob.cl/portal/1626/w3-article-119843.html
 *
 *  2. Libro de Asistencia Electrónico — Art. 33 CT / Dictamen 2927/58
 *     XML con hash de inmutabilidad SHA-256.
 *
 *  3. XML de Contratos de Trabajo — Registro DT (Art. 9 bis CT)
 *
 *  4. XML de Finiquitos — Ratificación DT
 *     Referencia: dt.gob.cl/portal/1626/w3-article-117245.html
 *
 * Los archivos se generan 100% en el servidor (Admin SDK) y se descargan
 * directamente desde el navegador. Ningún dato de nómina pasa por el cliente
 * sin autenticación.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import type { Trabajador, ContratoTrabajo, Finiquito } from "@/types/rrhh";
import {
  Loader2,
  Download,
  FileText,
  Building2,
  Clock,
  BookOpen,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { motion } from "framer-motion";
import { authFetch } from "@/lib/utils/authFetch";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { B2BButton } from "@/components/b2b/B2BButton";

// ── Helpers ──────────────────────────────────────────────────────────────────

function periodoActual(): string {
  return fechaISOLocal().slice(0, 7);
}

/** Mes anterior calendario. `setMonth(-1)` desborda el 31 de marzo a "3 de marzo", así que se arma desde año y mes. */
function periodoAnterior(): string {
  const hoy = new Date();
  const d = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  return fechaISOLocal(d).slice(0, 7);
}

function formatMes(periodo: string): string {
  const [y, m] = periodo.split("-");
  const meses = [
    "Enero","Febrero","Marzo","Abril","Mayo","Junio",
    "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre",
  ];
  return `${meses[parseInt(m) - 1]} ${y}`;
}

function diaVencimientoLRE(): number {
  return 15;
}

// ── Componentes de apoyo ──────────────────────────────────────────────────

function SectionCard({
  icon,
  iconColor,
  title,
  badge,
  referencia,
  children,
}: {
  icon: React.ReactNode;
  iconColor: string;
  title: string;
  badge?: string;
  referencia?: { label: string; href: string };
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm"
    >
      <div className="px-4 @md:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className={`p-2 rounded-xl ${iconColor} shrink-0`}>{icon}</div>
          <div className="min-w-0">
            <h2 className="font-black text-cuerpo text-[var(--text-primary)] leading-tight break-words">
              {title}
            </h2>
            {referencia && (
              <a
                href={referencia.href}
                target="_blank"
                rel="noreferrer noopener"
                className="text-caption text-[var(--status-info)] hover:underline flex items-center gap-2 mt-2"
              >
                {referencia.label}
                <ExternalLink aria-hidden size={10} />
              </a>
            )}
          </div>
        </div>
        {badge && (
          <span className="shrink-0 text-caption font-extrabold uppercase tracking-widest bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] px-2 py-1 rounded-full">
            {badge}
          </span>
        )}
      </div>
      <div className="p-4 @md:p-6">{children}</div>
    </motion.div>
  );
}

function StatChip({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-caption font-extrabold uppercase tracking-[0.1em] text-[var(--text-muted)]">
        {label}
      </span>
      <span className="text-cuerpo font-black text-[var(--text-primary)]">
        {value}
      </span>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────

export default function FiscalizacionDTPage() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [trabajadores, setTrabajadores] = useState<Record<string, Trabajador>>({});
  const [contratos, setContratos] = useState<ContratoTrabajo[]>([]);
  const [finiquitos, setFiniquitos] = useState<Finiquito[]>([]);
  const [orgPerfil, setOrgPerfil] = useState<{
    rut?: string;
    razonSocial?: string;
    nombre?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  /** Mes del libro de asistencia a exportar (default = mes en curso). */
  const [mesAsistencia, setMesAsistencia] = useState<string>(periodoActual());

  // Estados de descarga: clave → boolean
  const [descargando, setDescargando] = useState<Record<string, boolean>>({});

  // Período LRE seleccionado (default = mes anterior, que ya debe estar cerrado)
  const [periodoLRE, setPeriodoLRE] = useState<string>(periodoAnterior());

  // Stats de la última generación del LRE
  const [lreStats, setLreStats] = useState<{
    trabajadores: number;
    haberes: number;
    liquido: number;
    omitidos: number;
  } | null>(null);

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    setErrorCarga(null);
    try {
      const [perfil, trList, contList, finiqList] = await Promise.all([
        organizacionRepository.getPerfil(organizationId),
        rrhhDocumentosApplicationService.listTrabajadores(organizationId),
        rrhhDocumentosApplicationService.listContratos<ContratoTrabajo>(organizationId),
        rrhhDocumentosApplicationService.listFiniquitos<Finiquito>(organizationId),
      ]);
      setOrgPerfil(perfil as typeof orgPerfil);
      const trMap: Record<string, Trabajador> = {};
      trList.forEach((t) => { trMap[t.id] = t; });
      setTrabajadores(trMap);
      const porFechaDesc = (a?: { toMillis?: () => number }, b?: { toMillis?: () => number }) =>
        (b?.toMillis?.() ?? 0) - (a?.toMillis?.() ?? 0);
      setContratos([...contList].sort((a, b) => porFechaDesc(a.fechaInicio, b.fechaInicio)));
      setFiniquitos([...finiqList].sort((a, b) => porFechaDesc(a.fechaTermino, b.fechaTermino)));
    } catch (error) {
      console.error("Error cargando datos:", error);
      setErrorCarga("No se pudieron cargar los contratos y finiquitos. Revisa tu conexión e inténtalo de nuevo.");
      toast.error("No se pudieron cargar los datos.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => { cargar(); }, [cargar]);

  // El RUT y la razón social del XML los resuelve el SERVIDOR desde la ficha de
  // la empresa. Acá solo se avisa si falta el RUT: antes se caía a "11111111-1"
  // y se generaba un documento legal con un RUT inventado.
  const empresaSinRut = !orgPerfil?.rut?.trim();

  // ── Descarga genérica ───────────────────────────────────────────────────

  async function descargarBlob(
    url: string,
    payload: object,
    filenameFallback: string,
    onHeaders?: (h: Headers) => void,
  ): Promise<void> {
    const res = await authFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const json = await res.json().catch(() => ({})) as { error?: string };
      throw new Error(json.error ?? `Error HTTP ${res.status}`);
    }

    if (onHeaders) onHeaders(res.headers);

    const blob = await res.blob();
    const burl = URL.createObjectURL(blob);
    const cd = res.headers.get("Content-Disposition");
    let filename = filenameFallback;
    if (cd?.includes("filename=")) {
      const m = cd.match(/filename="(.+?)"/);
      if (m) filename = m[1];
    }
    const a = document.createElement("a");
    a.href = burl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(burl);
  }

  // ── LRE ────────────────────────────────────────────────────────────────

  const handleGenerarLRE = async () => {
    setDescargando((p) => ({ ...p, lre: true }));
    setLreStats(null);
    try {
      await descargarBlob(
        "/api/integraciones/lre/generate",
        { periodo: periodoLRE },
        `LRE_${periodoLRE.replace("-", "")}.csv`,
        (headers) => {
          setLreStats({
            trabajadores: parseInt(headers.get("X-LRE-Trabajadores") ?? "0"),
            haberes: parseInt(headers.get("X-LRE-TotalHaberes") ?? "0"),
            liquido: parseInt(headers.get("X-LRE-TotalLiquido") ?? "0"),
            omitidos: parseInt(headers.get("X-LRE-Omitidos") ?? "0"),
          });
        },
      );
      toast.success(`LRE ${formatMes(periodoLRE)} generado con los códigos del instructivo de la DT. Antes de la primera carga, compáralo con la plantilla de Mi DT.`);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "Error generando el LRE."));
    } finally {
      setDescargando((p) => ({ ...p, lre: false }));
    }
  };

  // ── Asistencia XML ──────────────────────────────────────────────────────

  const handleExportarAsistencia = async () => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mesAsistencia)) {
      toast.error("Elige el mes del libro de asistencia.");
      return;
    }
    setDescargando((p) => ({ ...p, asistencia: true }));
    try {
      let jornadas: number | null = null;
      await descargarBlob(
        "/api/integraciones/dt",
        { tipo: "libro_asistencia", mes: mesAsistencia },
        `DT_LibroAsistencia_${mesAsistencia}.xml`,
        (h) => {
          const n = Number(h.get("X-Libro-Jornadas"));
          jornadas = Number.isFinite(n) ? n : null;
        },
      );
      if (jornadas === 0) {
        toast.warning(`Libro de ${formatMes(mesAsistencia)} exportado, pero sin jornadas registradas en ese mes.`);
      } else {
        toast.success(`Libro de Asistencia exportado${jornadas ? ` (${jornadas} jornadas)` : ""}.`);
      }
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "Error al generar el XML."));
    } finally {
      setDescargando((p) => ({ ...p, asistencia: false }));
    }
  };

  // ── Contrato XML ────────────────────────────────────────────────────────

  const handleExportarContrato = async (c: ContratoTrabajo) => {
    setDescargando((p) => ({ ...p, [c.id]: true }));
    try {
      // Solo el id: el servidor lee el contrato y la empresa (con verificación de tenant).
      await descargarBlob(
        "/api/integraciones/dt",
        { tipo: "contrato", contratoId: c.id },
        `DT_Contrato_${c.trabajadorRut}.xml`,
      );
      toast.success("XML de Contrato generado.");
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "Error generando XML."));
    } finally {
      setDescargando((p) => ({ ...p, [c.id]: false }));
    }
  };

  // ── Finiquito XML ───────────────────────────────────────────────────────

  const handleExportarFiniquito = async (f: Finiquito) => {
    setDescargando((p) => ({ ...p, [f.id]: true }));
    try {
      const tr = trabajadores[f.trabajadorId];
      await descargarBlob(
        "/api/integraciones/dt",
        { tipo: "finiquito", finiquitoId: f.id },
        `DT_Finiquito_${tr?.rut ?? f.trabajadorRut ?? f.id}.xml`,
      );
      toast.success("XML de Finiquito generado.");
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "Error generando XML."));
    } finally {
      setDescargando((p) => ({ ...p, [f.id]: false }));
    }
  };

  // ── Render ────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-4">
        <Loader2 aria-hidden className="animate-spin text-[var(--text-muted)]" size={28} />
        <span className="text-caption text-[var(--text-muted)] font-medium">
          Cargando datos de cumplimiento DT...
        </span>
      </div>
    );
  }

  const fmtCLP = formatCLP;

  const diasParaVencimiento = diaVencimientoLRE() - new Date().getDate();

  return (
    <div className="p-4 @md:p-6 @3xl:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <EncabezadoPagina
        seccion="Recursos humanos"
        titulo="Portal Dirección del Trabajo"
        descripcion={
          <>
            Genera y descarga los archivos legales en el formato oficial de{" "}
            <a
              href="https://midt.dirtrab.cl"
              target="_blank"
              rel="noreferrer"
              className="text-[var(--status-info)] hover:underline font-semibold"
            >
              Mi DT
            </a>{" "}
            para su carga manual.
          </>
        }
      >
        {/* Alerta vencimiento LRE */}
        {diasParaVencimiento >= 0 && diasParaVencimiento <= 5 && (
          <p className="mt-4 inline-flex items-center gap-2 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] text-[var(--status-warning)] px-4 py-2 text-caption font-bold">
            <AlertTriangle aria-hidden size={16} className="shrink-0" />
            LRE vence en {diasParaVencimiento === 0 ? "HOY" : `${diasParaVencimiento} días`} — día {diaVencimientoLRE()} del mes
          </p>
        )}
      </EncabezadoPagina>

      {errorCarga && (
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-caption font-bold">
          <span className="flex items-center gap-2"><AlertTriangle aria-hidden size={16} className="shrink-0" /> {errorCarga}</span>
          <button onClick={() => void cargar()} className="px-4 py-2 rounded-lg border border-[var(--status-error)] text-caption font-bold hover:bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)]">
            Reintentar
          </button>
        </div>
      )}

      {empresaSinRut && (
        <div className="flex items-center gap-2 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] text-[var(--status-warning)] text-caption font-bold">
          <AlertTriangle aria-hidden size={16} className="shrink-0" />
          Tu empresa no tiene RUT registrado: los XML no se generarán hasta que lo completes en Mi Empresa → Perfil.
        </div>
      )}

      {/* ── 1. LRE ─────────────────────────────────────────────────────── */}
      <SectionCard
        icon={<FileSpreadsheet aria-hidden size={20} />}
        iconColor="bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)]"
        title="Libro de Remuneraciones Electrónico (LRE)"
        badge="Mensual · 15 días hábiles"
        referencia={{
          label: "Referencia oficial DT",
          href: "https://dt.gob.cl/portal/1626/w3-article-119843.html",
        }}
      >
        <div className="space-y-4">
          <p className="text-caption text-[var(--text-secondary)]">
            El empleador registra el LRE en <strong>Mi DT</strong> dentro de los 15 días hábiles del mes
            siguiente al pago (art. 62 del Código del Trabajo). El archivo usa los códigos de concepto del
            instructivo de carga de la DT (sueldo, gratificación, cotizaciones, impuesto, líquido) y se descarga
            en ANSI, como pide el instructivo.
          </p>

          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="fiscalizacion-periodo-lre" className="block text-caption font-extrabold uppercase tracking-[0.08em] text-[var(--text-muted)] mb-2">
                Período
              </label>
              <input
                id="fiscalizacion-periodo-lre"
                type="month"
                value={periodoLRE}
                onChange={(e) => { setPeriodoLRE(e.target.value); setLreStats(null); }}
                className="h-10 px-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] text-caption font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-info)_50%,transparent)]"
              />
            </div>

            <B2BButton
              onClick={handleGenerarLRE}
              disabled={descargando.lre}
              className="flex"
            >
              {descargando.lre ? (
                <Loader2 aria-hidden size={16} className="animate-spin" />
              ) : (
                <Download aria-hidden size={16} />
              )}
              Generar y Descargar CSV
            </B2BButton>
          </div>

          {/* Stats post-generación */}
          {lreStats && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-wrap gap-6 p-4 bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] rounded-xl"
            >
              <div className="flex items-center gap-2 text-[var(--status-success)] font-bold text-caption">
                <CheckCircle2 aria-hidden size={16} />
                LRE {formatMes(periodoLRE)} generado correctamente
              </div>
              <div className="flex flex-wrap gap-6 pl-2 border-l border-[color-mix(in_srgb,var(--status-success)_50%,transparent)]">
                <StatChip label="Trabajadores" value={lreStats.trabajadores} />
                <StatChip label="Total Haberes" value={fmtCLP(lreStats.haberes)} />
                <StatChip label="Total Líquido" value={fmtCLP(lreStats.liquido)} />
                {lreStats.omitidos > 0 && (
                  <div className="flex items-center gap-2 text-[var(--status-warning)] text-caption font-bold">
                    <AlertTriangle aria-hidden size={13} />
                    {lreStats.omitidos} liquidación(es) en borrador omitidas
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Instrucción de carga */}
          <div className="flex items-start gap-2 text-caption text-[var(--text-muted)] font-medium bg-[var(--bg-elevated)] rounded-xl p-4 border border-[var(--border-subtle)]">
            <ChevronRight aria-hidden size={14} className="mt-2 shrink-0 text-[var(--text-secondary)]" />
            Una vez descargado el CSV, ingresa a{" "}
            <a href="https://midt.dirtrab.cl" target="_blank" rel="noreferrer" className="text-[var(--status-info)] hover:underline font-semibold mx-1">
              midt.dirtrab.cl
            </a>
            {" → Empleadores → Libro de Remuneraciones → Subir archivo."}
          </div>
        </div>
      </SectionCard>

      {/* ── 2. Libro de Asistencia ─────────────────────────────────────── */}
      <SectionCard
        icon={<Clock aria-hidden size={20} />}
        iconColor="bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]"
        title="Libro de Asistencia Electrónico"
        referencia={{
          label: "Art. 33 CT / Dictamen DT 2927/58",
          href: "https://dt.gob.cl/portal/1626/w3-article-100393.html",
        }}
      >
        <div className="flex flex-col @4xl:flex-row @4xl:items-end justify-between gap-4">
          <p className="text-caption text-[var(--text-secondary)] max-w-xl">
            Exporta un XML con el resumen diario de cada trabajador del mes (entrada, salida,
            colación, horas ordinarias y extra, anomalías) y un hash SHA-256 del contenido.
            Se arma con las jornadas registradas por marcaje; los meses sin marcajes salen con 0
            jornadas. Presentar ante Inspección del Trabajo cuando sea requerido.
          </p>
          <div className="flex flex-wrap items-end gap-4 shrink-0">
            <div>
              <label htmlFor="fiscalizacion-mes-asistencia" className="block text-caption font-extrabold uppercase tracking-[0.08em] text-[var(--text-muted)] mb-2">
                Mes
              </label>
              <input
                id="fiscalizacion-mes-asistencia"
                type="month"
                value={mesAsistencia}
                onChange={(e) => setMesAsistencia(e.target.value)}
                className="h-10 px-4 rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] text-caption font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-info)_50%,transparent)]"
              />
            </div>
            <button
              onClick={handleExportarAsistencia}
              disabled={descargando.asistencia || empresaSinRut}
              className="h-10 flex items-center gap-2 px-6 rounded-xl bg-[var(--status-success)] hover:brightness-110 text-[var(--bg-surface)] text-caption font-bold shadow-md transition-opacity disabled:opacity-50"
            >
              {descargando.asistencia ? (
                <Loader2 aria-hidden size={16} className="animate-spin" />
              ) : (
                <Download aria-hidden size={16} />
              )}
              Exportar XML
            </button>
          </div>
        </div>
      </SectionCard>

      {/* ── 3 & 4. Contratos y Finiquitos ─────────────────────────────── */}
      <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-6">

        {/* Contratos */}
        <SectionCard
          icon={<Building2 aria-hidden size={20} />}
          iconColor="bg-[var(--primary)]/10 text-[var(--primary)]"
          title="Contratos — XML DT"
          referencia={{
            label: "Registro de Contrato de Trabajo — DT",
            href: "https://dt.gob.cl/portal/1626/w3-article-121013.html",
          }}
        >
          <div className="overflow-y-auto max-h-[400px] -mx-4 px-4 @md:-mx-6 @md:px-6">
            {contratos.length === 0 ? (
              <p className="text-caption text-[var(--text-muted)] text-center py-8">No hay contratos registrados.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-[var(--bg-surface)]">
                    <tr className="border-b border-[var(--border-subtle)]">
                      <th className="pb-2 text-caption font-extrabold uppercase tracking-[0.15em] text-[var(--text-muted)]">Trabajador</th>
                      <th className="pb-2 text-caption font-extrabold uppercase tracking-[0.15em] text-[var(--text-muted)]">Inicio</th>
                      <th className="pb-2 text-right text-caption font-extrabold uppercase tracking-[0.15em] text-[var(--text-muted)]">XML</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {contratos.map((c) => (
                      <tr key={c.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-2 pr-3">
                          <div className="text-caption font-semibold text-[var(--text-primary)]">{c.trabajadorNombre}</div>
                          <div className="text-caption font-mono text-[var(--text-muted)]">{c.trabajadorRut}</div>
                        </td>
                        <td className="py-2 text-caption font-mono text-[var(--text-secondary)]">
                          {formatFechaCL(c.fechaInicio)}
                        </td>
                        <td className="py-2 text-right">
                          <B2BButton
                            onClick={() => handleExportarContrato(c)}
                            disabled={!!descargando[c.id] || empresaSinRut}
                            tamano="sm"
                          >
                            {descargando[c.id] ? <Loader2 aria-hidden size={11} className="animate-spin" /> : <FileText aria-hidden size={11} />}
                            Exportar
                          </B2BButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </SectionCard>

        {/* Finiquitos */}
        <SectionCard
          icon={<BookOpen aria-hidden size={20} />}
          iconColor="bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)]"
          title="Finiquitos — XML DT"
          referencia={{
            label: "Ratificación de Finiquito — DT",
            href: "https://dt.gob.cl/portal/1626/w3-article-117245.html",
          }}
        >
          <div className="overflow-y-auto max-h-[400px] -mx-4 px-4 @md:-mx-6 @md:px-6">
            {finiquitos.length === 0 ? (
              <p className="text-caption text-[var(--text-muted)] text-center py-8">No hay finiquitos registrados.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-[var(--bg-surface)]">
                    <tr className="border-b border-[var(--border-subtle)]">
                      <th className="pb-2 text-caption font-extrabold uppercase tracking-[0.15em] text-[var(--text-muted)]">Trabajador</th>
                      <th className="pb-2 text-caption font-extrabold uppercase tracking-[0.15em] text-[var(--text-muted)]">Término</th>
                      <th className="pb-2 text-right text-caption font-extrabold uppercase tracking-[0.15em] text-[var(--text-muted)]">XML</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {finiquitos.map((f) => {
                      const tr = trabajadores[f.trabajadorId];
                      return (
                        <tr key={f.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                          <td className="py-2 pr-3">
                            <div className="text-caption font-semibold text-[var(--text-primary)]">
                              {tr ? `${tr.nombres} ${tr.apellidos}` : (f.trabajadorNombre ?? f.trabajadorId)}
                            </div>
                            <div className="text-caption font-mono text-[var(--text-muted)]">{tr?.rut ?? f.trabajadorRut ?? "—"}</div>
                          </td>
                          <td className="py-2 text-caption font-mono text-[var(--text-secondary)]">
                            {formatFechaCL(f.fechaTermino)}
                          </td>
                          <td className="py-2 text-right">
                            <button
                              onClick={() => handleExportarFiniquito(f)}
                              disabled={!!descargando[f.id] || empresaSinRut}
                              className="inline-flex items-center gap-2 px-2 py-1 rounded-lg bg-[var(--status-warning)] text-[var(--bg-surface)] text-caption font-bold hover:brightness-110 disabled:opacity-50 transition-colors"
                            >
                              {descargando[f.id] ? <Loader2 aria-hidden size={11} className="animate-spin" /> : <Download aria-hidden size={11} />}
                              Exportar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      {/* Nota legal ────────────────────────────────────────────────────── */}
      <p className="text-caption text-[var(--text-muted)] text-center pt-2">
        Los archivos generados son un insumo para el trámite. La carga final siempre se realiza manualmente en{" "}
        <a href="https://midt.dirtrab.cl" target="_blank" rel="noreferrer" className="hover:underline text-[var(--status-info)]">midt.dirtrab.cl</a>.
        ObraPro Chile no está integrado directamente a la API de la Dirección del Trabajo — los datos no se envían
        automáticamente al gobierno.
      </p>
    </div>
  );
}
