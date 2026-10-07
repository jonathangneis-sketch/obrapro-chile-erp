"use client";

import React from "react";
import { 
  Users, 
  LayoutList, 
  FolderOpen, 
  Award, 
  CheckSquare, 
  Clock, 
  ArrowRightLeft, 
  Calendar, 
  FileText, 
  BadgeDollarSign, 
  HeartPulse, 
  Building2, 
  UserCircle, 
  Briefcase, 
  GraduationCap,
  ShieldCheck,
  FileEdit
} from "lucide-react";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";
import { HrAlertsPanel } from "@/components/rrhh/HrAlertsPanel";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import { useAsistenciaHoy } from "@/hooks/useAsistenciaHoy";
import { useVencimientosRRHH } from "@/hooks/useVencimientosRRHH";
import Link from "next/link";

const subcontratoRepo = new SubcontratoRepository();

export default function RrhhHubPage() {
  const { sesion } = useAuth();
  // null = cargando; "error" = la lectura falló (no se muestra un número falso).
  const [dotacion, setDotacion] = React.useState<number | null | "error">(null);
  const [subcontratos, setSubcontratos] = React.useState<number | null | "error">(null);
  const asistencia = useAsistenciaHoy();
  const vencimientos = useVencimientosRRHH();

  React.useEffect(() => {
    if (!sesion?.organizationId) return;

    rrhhDocumentosApplicationService.listTrabajadoresActivos(sesion.organizationId)
      .then(trabajadores => setDotacion(trabajadores.length))
      .catch((e) => { console.error(e); setDotacion("error"); });

    subcontratoRepo.listByOrganizationFlat(sesion.organizationId)
      .then(subs => setSubcontratos(subs.length))
      .catch((e) => { console.error(e); setSubcontratos("error"); });
  }, [sesion?.organizationId]);

  const valor = (v: number | null | "error") => (v === null ? "…" : v === "error" ? "N/D" : v);

  // Asistencia de hoy: presentes / dotación esperada.
  const asistenciaTexto = asistencia.loading
    ? "…"
    : !asistencia.disponible
      ? "N/D"
      : asistencia.dotacionEsperada === 0
        ? "Sin dotación"
        : `${asistencia.presentes}/${asistencia.dotacionEsperada}`;
  const asistenciaDetalle = asistencia.loading
    ? "Cargando marcas de hoy"
    : !asistencia.disponible
      ? "No se pudo leer la asistencia"
      : asistencia.dotacionEsperada === 0
        ? "No hay trabajadores activos"
        : asistencia.sinMarca === 0
          ? "Todos marcaron hoy"
          : `${asistencia.sinMarca} sin marca hoy`;

  // Cumplimiento: vencidos + críticos + urgentes según vencimientosRRHHService
  // (contratos a plazo, visas, acreditaciones, exámenes, ODI, EPP,
  // cotizaciones, feriado acumulado).
  const cumplimientoTexto = vencimientos.loading
    ? "…"
    : vencimientos.error
      ? "N/D"
      : vencimientos.pendientes === 0
        ? "0"
        : String(vencimientos.pendientes);
  const cumplimientoDetalle = vencimientos.loading
    ? "Verificando vencimientos"
    : vencimientos.error
      ? "No se pudo verificar"
      : vencimientos.pendientes === 0
        ? "Sin vencimientos pendientes"
        : `pendientes · ${vencimientos.trabajadoresAfectados} trabajador(es)`;

  return (
    <div className="flex flex-col p-4 @md:p-6 @4xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-[var(--primary)]" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Centro de Operaciones
              </p>
            </div>
            
            <h1 className="text-4xl @2xl:text-5xl @5xl:text-6xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight break-words">
              Recursos Humanos
            </h1>
            <p className="text-sm md:text-base font-mono text-[var(--text-primary)] mt-4 max-w-2xl leading-relaxed">
              Gestión integral del talento. Nómina, remuneraciones, asistencia, ciclo de vida del empleado y cumplimiento laboral consolidado.
            </p>
          </div>
        </div>

        {/* ── ROW 2: Métricas (KPIs) ── */}
        <div className="grid grid-cols-1 @3xl:grid-cols-3 gap-4">
          
          {/* Dotación Activa */}
          <div className="min-w-0 bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-wrap items-center justify-between gap-4 group hover:bg-[var(--text-primary)] transition-colors duration-300">
            <div className="flex flex-col gap-2 min-w-0">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2 group-hover:text-[var(--bg-surface)]">
                <Users size={14} /> Dotación Activa
              </span>
              <div className="text-4xl font-mono font-black text-[var(--text-primary)] group-hover:text-[var(--bg-surface)]">
                {valor(dotacion)}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 text-right">
              <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--bg-surface)]">
                Subcontratos
              </span>
              <div className="text-2xl font-mono font-bold text-[var(--text-primary)] group-hover:text-[var(--bg-surface)]">
                {valor(subcontratos)}
              </div>
            </div>
          </div>

          {/* Asistencia de hoy */}
          <Link
            href="/dashboard/rrhh/asistencia"
            className="min-w-0 bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-col justify-center gap-2 group hover:bg-[var(--text-primary)] transition-colors duration-300"
          >
            <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--bg-surface)]">Asistencia Hoy</span>
            <div className="text-4xl font-mono font-black text-[var(--text-primary)] group-hover:text-[var(--bg-surface)] break-words">{asistenciaTexto}</div>
            <span className="text-xs font-mono font-bold text-[var(--text-secondary)] group-hover:text-[var(--bg-surface)]">{asistenciaDetalle}</span>
          </Link>

          {/* Cumplimiento legal */}
          <Link
            href="/dashboard/rrhh/vencimientos"
            className="min-w-0 bg-[var(--bg-surface)] border border-[var(--text-primary)] p-6 flex flex-col justify-center gap-2 group hover:bg-[var(--text-primary)] transition-colors duration-300"
          >
            <span className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest group-hover:text-[var(--bg-surface)]">Cumplimiento Legal</span>
            <div
              className={`text-4xl font-mono font-black break-words group-hover:text-[var(--bg-surface)] ${
                !vencimientos.loading && !vencimientos.error && vencimientos.pendientes > 0
                  ? "text-[var(--status-error)]"
                  : "text-[var(--text-primary)]"
              }`}
            >
              {cumplimientoTexto}
            </div>
            <span className="text-xs font-mono font-bold text-[var(--text-secondary)] group-hover:text-[var(--bg-surface)]">{cumplimientoDetalle}</span>
          </Link>
        </div>

        {/* ── ROW 3: Módulos del Sistema ── */}
        <div className="grid grid-cols-1 @6xl:grid-cols-4 gap-6">
          
          {/* Main Modules (Left Column) */}
          <div className="@6xl:col-span-3 grid grid-cols-1 @2xl:grid-cols-2 gap-6">
            
            {/* 1. Personas y Expedientes */}
            <PremiumModuleCard
              title="1. Personas y Expedientes"
              icon={<Briefcase size={22} />}
              themeColor="blue"
              links={[
                { label: "Directorio (Fichas y Expedientes)", href: "/dashboard/rrhh/trabajadores", icon: <Users size={18} /> },
                { label: "Contratos de Trabajo", href: "/dashboard/rrhh/contratos", icon: <FileText size={18} />, badge: "Código del Trabajo" },
                { label: "Documentos de Empresa", href: "/dashboard/rrhh/documentos-empresa", icon: <FolderOpen size={18} /> },
              ]}
            />

            {/* 2. Asistencia y Jornada */}
            <PremiumModuleCard
              title="2. Asistencia y Jornada"
              icon={<Clock size={22} />}
              themeColor="green"
              links={[
                { label: "Asistencia Diaria", href: "/dashboard/rrhh/asistencia", icon: <Clock size={18} /> },
                { label: "Control y Conciliación", href: "/dashboard/rrhh/conciliacion", icon: <ArrowRightLeft size={18} />, badge: "Art. 33 CT" },
                { label: "Marcaje Legal (QR) vs Digitado", href: "/dashboard/rrhh/asistencia/legal", icon: <ShieldCheck size={18} />, badge: "Res. Ex. 38" },
                { label: "Vacaciones y Permisos", href: "/dashboard/rrhh/vacaciones", icon: <Calendar size={18} />, badge: "Art. 67 CT" },
              ]}
            />

            {/* 3. Remuneraciones */}
            <PremiumModuleCard
              title="3. Remuneraciones"
              icon={<BadgeDollarSign size={22} />}
              themeColor="orange"
              links={[
                { label: "Liquidaciones", href: "/dashboard/rrhh/liquidaciones", icon: <FileText size={18} /> },
                { label: "Costos por Obra (Cotizaciones)", href: "/dashboard/rrhh/costos-por-obra", icon: <Building2 size={18} /> },
                { label: "Cotizaciones Pagadas por Obra", href: "/dashboard/rrhh/cotizaciones-por-obra", icon: <Building2 size={18} /> },
                { label: "Certificados Laborales", href: "/dashboard/rrhh/certificados", icon: <Award size={18} /> },
                { label: "Trabajo a Trato", href: "/dashboard/rrhh/tratos", icon: <Briefcase size={18} />, badge: "Art. 44 CT" },
                { label: "Previred y Mutuales", href: "/dashboard/rrhh/previred-mutual", icon: <Building2 size={18} />, badge: "Ley 16.744" },
                { label: "Finiquitos", href: "/dashboard/rrhh/finiquitos", icon: <FileText size={18} /> },
              ]}
            />

            {/* 4. Cumplimiento Laboral */}
            <PremiumModuleCard
              title="4. Cumplimiento Laboral"
              icon={<CheckSquare size={22} />}
              themeColor="gray"
              links={[
                { label: "Vencimientos y Alertas", href: "/dashboard/rrhh/vencimientos", icon: <Clock size={18} /> },
                { label: "Derechos ARCOP", href: "/dashboard/rrhh/derechos-arcop", icon: <FileEdit size={18} />, badge: "Ley 21.719" },
                { label: "Ley Karin (Denuncias)", href: "/dashboard/rrhh/ley-karin", icon: <ShieldCheck size={18} />, badge: "Ley 21.643" },
                { label: "Documentos de Empresa", href: "/dashboard/rrhh/documentos-empresa", icon: <FolderOpen size={18} /> },
                { label: "Fiscalización DT", href: "/dashboard/rrhh/fiscalizacion-dt", icon: <FileText size={18} /> },
                { label: "Comité Paritario", href: "/dashboard/rrhh/cphs", icon: <Users size={18} />, badge: "DS N°54" },
                { label: "Capacitación SENCE", href: "/dashboard/rrhh/sence", icon: <GraduationCap size={18} /> },
              ]}
            />
          </div>

          {/* Alerts Panel (Right Column) */}
          <div className="@6xl:col-span-1 min-w-0 border border-[var(--text-primary)] bg-[var(--bg-surface)] overflow-hidden">
            <HrAlertsPanel datos={vencimientos} />
          </div>
        </div>
      </div>
    </div>
  );
}
