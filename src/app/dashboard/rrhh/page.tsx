"use client";

import React from "react";
import Link from "next/link";
import {
  Users,
  FileText,
  DollarSign,
  FolderOpen,
  Send,
  CalendarDays,
  Award,
  List,
  Building2,
  Cake,
  ShieldAlert,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Hammer,
  Landmark,
  LogOut,
  GraduationCap,
  ShieldCheck,
  CalendarClock
} from "lucide-react";

// ── Configuración de módulos ────────────────────────────────────────────────

interface ModuleConfig {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  accent: string;
  normativa: string;
  isNew?: boolean;
  group: GroupId;
}

/**
 * Taxonomía por CICLO DE VIDA del trabajador, no por afinidad temática.
 *
 * Reemplaza a los grupos anteriores ("Datos Empleado" / "Vacaciones" /
 * "Empresa"), que mezclaban naturalezas: Remuneraciones —el módulo de mayor
 * valor— quedaba suelto dentro de "Datos Empleado", y no existía ningún grupo
 * de Egreso pese a que Finiquitos está construido.
 */
type GroupId =
  | "ingreso"
  | "operacion"
  | "remuneraciones"
  | "egreso"
  | "cumplimiento";

const MODULES: ModuleConfig[] = [
  // ── Datos Empleado
  {
    title: "Ficha de Empleado",
    description: "Información personal, perfiles y datos de contacto de los trabajadores.",
    href: "/dashboard/rrhh/trabajadores",
    icon: Users,
    accent: "blue",
    normativa: "Registro Base",
    group: "ingreso",
  },
  {
    title: "Contratos",
    description: "Gestión de contratos laborales, anexos y términos de relación laboral.",
    href: "/dashboard/rrhh/contratos",
    icon: FileText,
    accent: "emerald",
    normativa: "Código del Trabajo",
    group: "ingreso",
  },
  {
    title: "Remuneraciones",
    description: "Liquidaciones de sueldo, anticipos y haberes imponibles.",
    href: "/dashboard/rrhh/liquidaciones",
    icon: DollarSign,
    accent: "amber",
    normativa: "Dirección del Trabajo",
    group: "remuneraciones",
  },
  {
    title: "Documentos Empleado",
    description: "Cargas familiares, licencias médicas y documentos firmados.",
    href: "/dashboard/rrhh/documentos",
    icon: FolderOpen,
    accent: "indigo",
    normativa: "Carpeta Personal",
    group: "ingreso",
  },
  {
    // Antes se llamaba "Solicitudes" y decía "Peticiones administrativas y
    // aprobaciones pendientes", pero apunta al control de asistencia diaria:
    // etiqueta y destino no coincidían. Se renombra a lo que realmente hace.
    // El buzón de solicitudes/permisos como tal no existe todavía.
    title: "Asistencia Diaria",
    description: "Registro diario de asistencia por obra, con imputación a partida de costo.",
    href: "/dashboard/rrhh/asistencia",
    icon: Send,
    accent: "purple",
    normativa: "Art. 33 Código del Trabajo",
    group: "operacion",
  },

  // ── Vacaciones
  {
    title: "Vacaciones",
    description: "Feriado legal, progresivo y comprobantes de feriado anual.",
    href: "/dashboard/rrhh/vacaciones",
    icon: CalendarDays,
    accent: "teal",
    normativa: "Art. 67 Código del Trabajo",
    group: "operacion",
  },
  {
    title: "Certificados de Antigüedad",
    description: "Emisión de certificados laborales, antigüedad y renta.",
    href: "/dashboard/rrhh/certificados",
    icon: Award,
    accent: "rose",
    normativa: "Acreditación Laboral",
    group: "egreso",
  },

  // ── Empresa
  {
    title: "Lista de Empleados",
    description: "Directorio completo de colaboradores activos e inactivos.",
    href: "/dashboard/rrhh/lista",
    icon: List,
    accent: "slate",
    normativa: "Directorio",
    group: "cumplimiento",
  },
  {
    title: "Documentos Empresa",
    description: "Reglamento interno, políticas corporativas y anexos generales.",
    href: "/dashboard/rrhh/documentos-empresa",
    icon: Building2,
    accent: "blue",
    normativa: "Políticas Internas",
    group: "cumplimiento",
  },
  {
    title: "Cumpleaños",
    description: "Calendario de natalicios y notificaciones para el equipo.",
    href: "/dashboard/rrhh/cumpleanos",
    icon: Cake,
    accent: "pink",
    normativa: "Clima Laboral",
    group: "cumplimiento",
  },
  {
    title: "Ley Karín",
    description: "Protocolos de prevención, canal de denuncia y plazos de investigación por acoso laboral.",
    href: "/dashboard/rrhh/ley-karin",
    icon: ShieldAlert,
    accent: "rose",
    normativa: "Ley N°21.643",
    isNew: true,
    group: "cumplimiento",
  },

  // ── Módulos que existían construidos pero NO estaban publicados en el hub
  //    (auditoría 2026-08-13: 17 módulos en el filesystem, 11 enlazados).
  //    Eran ~147 KB de producto inalcanzable desde la navegación.
  {
    title: "Control de Asistencia",
    description: "Marcaje diario, horas extras y atrasos por obra y cuadrilla.",
    href: "/dashboard/rrhh/asistencia-global",
    icon: ClipboardCheck,
    accent: "cyan",
    normativa: "Art. 33 Código del Trabajo",
    group: "operacion",
  },
  {
    title: "Trabajo a Trato",
    description: "Pago por avance físico de partidas, con cierre y liquidación por cuadrilla.",
    href: "/dashboard/rrhh/tratos",
    icon: Hammer,
    accent: "amber",
    normativa: "Art. 44 Código del Trabajo",
    group: "remuneraciones",
  },
  {
    title: "Previred y Mutual",
    description: "Declaración mensual de cotizaciones previsionales, AFP, salud y mutualidad.",
    href: "/dashboard/rrhh/previred-mutual",
    icon: Landmark,
    accent: "indigo",
    normativa: "DL 3.500 · Ley N°16.744",
    group: "remuneraciones",
  },
  {
    title: "Finiquitos",
    description: "Término de relación laboral, cálculo de indemnizaciones y ratificación.",
    href: "/dashboard/rrhh/finiquitos",
    icon: LogOut,
    accent: "red",
    normativa: "Art. 177 Código del Trabajo",
    group: "egreso",
  },
  {
    title: "Capacitación SENCE",
    description: "Cursos OTEC y uso de la franquicia tributaria del 1% de la planilla.",
    href: "/dashboard/rrhh/sence",
    icon: GraduationCap,
    accent: "violet",
    normativa: "Ley N°19.518",
    group: "operacion",
  },
  {
    title: "Comité Paritario (CPHS)",
    description: "Constitución, actas y acuerdos del Comité Paritario de Higiene y Seguridad.",
    href: "/dashboard/rrhh/cphs",
    icon: ShieldCheck,
    accent: "teal",
    normativa: "Ley N°16.744 · DS N°54",
    group: "cumplimiento",
  },
  {
    title: "Vencimientos y Cumplimiento",
    description: "Alertas de contratos a plazo fijo, visas, acreditaciones, exámenes ocupacionales, ODI y EPP.",
    href: "/dashboard/rrhh/vencimientos",
    icon: CalendarClock,
    accent: "amber",
    normativa: "Art. 159 N°4 CT · Ley N°16.744",
    isNew: true,
    group: "cumplimiento",
  },
];

const GROUPS = [
  { id: "ingreso", label: "Ingreso", description: "Alta del trabajador, contrato y carpeta personal" },
  { id: "operacion", label: "Operación", description: "Asistencia, permisos, feriado legal y capacitación" },
  { id: "remuneraciones", label: "Remuneraciones", description: "Liquidaciones, trato y obligaciones previsionales" },
  { id: "egreso", label: "Egreso", description: "Término de relación laboral y acreditaciones" },
  { id: "cumplimiento", label: "Cumplimiento y Empresa", description: "Normativa obligatoria, directorio y clima laboral" },
] as const;

/**
 * Diccionario de acentos con strings LITERALES completos.
 *
 * ⚠️ Obligatorio por la regla JIT de Tailwind: este componente construía las
 * clases interpolando (`bg-${mod.accent}-500/10`), y el compilador elimina lo
 * que no puede leer estáticamente. Resultado: los acentos de color de TODAS
 * las tarjetas del hub nunca se renderizaron — el halo de hover y el color del
 * icono simplemente no existían en el CSS final. Corregido 2026-08-13.
 */
const ACCENT: Record<string, { halo: string; icono: string }> = {
  blue: { halo: "bg-blue-500/5", icono: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
  emerald: { halo: "bg-emerald-500/5", icono: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  amber: { halo: "bg-amber-500/5", icono: "bg-amber-500/10 text-amber-500 border-amber-500/20" },
  indigo: { halo: "bg-indigo-500/5", icono: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20" },
  purple: { halo: "bg-purple-500/5", icono: "bg-purple-500/10 text-purple-500 border-purple-500/20" },
  teal: { halo: "bg-teal-500/5", icono: "bg-teal-500/10 text-teal-500 border-teal-500/20" },
  rose: { halo: "bg-rose-500/5", icono: "bg-rose-500/10 text-rose-500 border-rose-500/20" },
  slate: { halo: "bg-slate-500/5", icono: "bg-slate-500/10 text-slate-500 border-slate-500/20" },
  pink: { halo: "bg-pink-500/5", icono: "bg-pink-500/10 text-pink-500 border-pink-500/20" },
  cyan: { halo: "bg-cyan-500/5", icono: "bg-cyan-500/10 text-cyan-500 border-cyan-500/20" },
  violet: { halo: "bg-violet-500/5", icono: "bg-violet-500/10 text-violet-500 border-violet-500/20" },
  red: { halo: "bg-red-500/5", icono: "bg-red-500/10 text-red-500 border-red-500/20" },
};

const ACCENT_FALLBACK = ACCENT.slate;

// ── Componente Tarjeta de Módulo ──────────────────────────────────────────────

function ModuleCard({ mod, index }: { mod: ModuleConfig; index: number }) {
  const Icon = mod.icon;
  const accent = ACCENT[mod.accent] ?? ACCENT_FALLBACK;

  return (
    <Link
      href={mod.href}
      className={`group relative flex flex-col justify-between p-5 rounded-2xl transition-all duration-500 bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:shadow-xl overflow-hidden hover:-translate-y-1`}
    >
      <div className={`absolute inset-0 ${accent.halo} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

      <div className="relative z-10 flex items-start justify-between mb-6">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${accent.icono} group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-inner`}>
          <Icon size={18} strokeWidth={2} />
        </div>
        
        <div className="flex flex-col items-end gap-1.5">
          <span className="font-mono text-[10px] font-black tracking-[0.2em] text-[var(--text-muted)] opacity-60">
            {String(index).padStart(2, "0")}
          </span>
          {mod.isNew && (
            <span className="px-2 py-0.5 text-[8px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-md">
              NUEVO
            </span>
          )}
        </div>
      </div>

      <div className="relative z-10">
        <h3 className="font-sora text-base font-bold tracking-tight text-[var(--text-primary)] mb-1.5 group-hover:text-[var(--primary)] transition-colors">
          {mod.title}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-medium">
          {mod.description}
        </p>
        
        <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
          <div className="flex items-center gap-1.5 text-[9px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
            <BookOpen size={10} className="text-[var(--text-muted)]" />
            {mod.normativa}
          </div>
          <div className="w-7 h-7 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center border border-[var(--border-subtle)] group-hover:bg-[var(--primary)] group-hover:border-[var(--primary)] transition-colors">
            <ArrowRight size={12} className="text-[var(--text-secondary)] group-hover:text-white transition-colors" />
          </div>
        </div>
      </div>
    </Link>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function RRHHHubPage() {
  return (
    <div className="min-h-screen max-w-[1400px] mx-auto px-6 md:px-12 pb-24 pt-12">
      <div className="mb-16 md:mb-20">
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <div className="absolute inset-0 bg-blue-500 rounded-xl blur-md opacity-20" />
            <Users size={16} className="text-blue-500 relative z-10" />
          </div>
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
            Centro de Operaciones / Módulo Principal
          </span>
        </div>
        
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-6 font-sora">
              Recursos{" "}
              <span className="italic font-serif font-normal text-blue-500 relative">
                Humanos
                <div className="absolute -bottom-2 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-transparent rounded-full" />
              </span>
            </h1>
            <p className="text-base md:text-lg text-[var(--text-secondary)] leading-relaxed font-medium">
              Gestión integral del capital humano de la empresa. Contratos, remuneraciones, control de asistencia, desarrollo organizacional y cumplimiento normativo en un solo lugar.
            </p>
          </div>
          
          <div className="hidden lg:flex items-center gap-4 bg-[var(--bg-surface)] p-5 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
            {/* Antes mostraba `{MODULES.length}/{MODULES.length}` — una
                tautología que siempre da "N de N" y por tanto nunca puede
                revelar un desfase. Decía "11/11" mientras existían 17 módulos
                construidos en el filesystem: 6 estaban sin publicar. Ahora se
                muestra el conteo real y su desglose por etapa, sin denominador
                inventado. */}
            <div className="text-right">
              <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Módulos</div>
              <div className="text-2xl font-black text-[var(--text-primary)]">{MODULES.length}</div>
            </div>
            <div className="w-px h-12 bg-[var(--border-subtle)]" />
            <div className="text-right">
              <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Etapas</div>
              <div className="text-2xl font-black text-[var(--text-primary)]">{GROUPS.length}</div>
            </div>
            <div className="w-px h-12 bg-[var(--border-subtle)]" />
            <div className="text-left">
              <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Ciclo de Vida</div>
              <div className="flex items-center gap-2 text-sm font-bold text-blue-500 bg-blue-500/10 px-3 py-1 rounded-lg">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                Ingreso → Egreso
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-16 md:space-y-24">
        {GROUPS.map((group, gIdx) => {
          const groupModules = MODULES.filter((m) => m.group === group.id);
          const groupNumber = String(gIdx + 1).padStart(2, "0");
          
          return (
            <div key={group.id} className="relative">
              <div className="hidden lg:block absolute left-[31px] top-24 bottom-[-60px] w-px bg-gradient-to-b from-[var(--border-strong)] to-transparent opacity-20" />
              
              <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">
                
                <div className="lg:w-1/4 shrink-0 relative z-10">
                  <div className="sticky top-24">
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shadow-inner font-mono text-xl font-black text-blue-500">
                        {groupNumber}
                      </div>
                      <div className="h-px flex-1 bg-[var(--border-subtle)] lg:hidden" />
                    </div>
                    <h2 className="font-sora text-2xl font-black tracking-tight text-[var(--text-primary)] mb-3 leading-tight">
                      {group.label}
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed font-medium">
                      {group.description}
                    </p>
                  </div>
                </div>

                <div className="lg:w-3/4">
                  <div className={`grid gap-6 ${
                    groupModules.length === 3
                      ? "grid-cols-1 md:grid-cols-3"
                      : groupModules.length === 1
                      ? "grid-cols-1 md:grid-cols-2"
                      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                  }`}>
                    {groupModules.map((mod) => (
                      <ModuleCard 
                        key={mod.href} 
                        mod={mod} 
                        index={MODULES.indexOf(mod) + 1} 
                      />
                    ))}
                  </div>
                </div>
                
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
