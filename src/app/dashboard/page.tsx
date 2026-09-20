'use client';
import { cn } from '@/lib/utils';
import React from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useFinanzasDashboard } from '@/hooks/useFinanzasDashboard';
import { useAuth } from '@/contexts/AuthContext';
import { useRiesgosKPIs } from '@/hooks/useRiesgosKPIs';
import { motion } from 'framer-motion';
import {
  FolderKanban, DollarSign, TrendingUp, AlertTriangle,
  Building2, ArrowRight, Plus, ArrowUpRight, ShoppingCart,
  Users, CalendarDays, HardHat, FileText, Loader2,
  ShieldAlert, ClipboardX,
} from 'lucide-react';
import Link from 'next/link';

// Nuevos widgets Executive "WOW"
import { HealthStatusWidget } from '@/components/dashboard/HealthStatusWidget';
import { RRHHSemaphoreWidget } from '@/components/dashboard/RRHHSemaphoreWidget';
import { EnterpriseExportWidget } from '@/components/dashboard/EnterpriseExportWidget';
import { FinancialSnapshotWidget } from '@/components/dashboard/FinancialSnapshotWidget';
import { ComplianceScoreWidget } from '@/components/dashboard/ComplianceScoreWidget';
import { BentoGrid, BentoGridItem } from "@/components/ui/BentoGrid";


const fmt  = (n: number) =>
  new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n);
const fmtM = (n: number) => {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000)     return `$${(n / 1_000_000).toFixed(1)}M`;
  return fmt(n);
};

// ── KPI Bento (Rediseñado High-End) ──────────────────────────────────────────

function KPIBento({ label, value, sub, color, icon: Icon }: {
  label: string; value: string | number; sub: string;
  color: string; icon: React.ElementType;
}) {
  return (
    <div className="relative bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[2rem] p-6 flex flex-col justify-between gap-6 overflow-hidden transition-all duration-300 hover:shadow-md hover:border-[var(--border-default)] group">
      {/* Decorative Blur */}
      <div 
        className="absolute -top-10 -right-10 w-32 h-32 rounded-full blur-3xl opacity-10 transition-opacity duration-300 group-hover:opacity-20 pointer-events-none"
        style={{ background: color }}
      />
      <div className="flex items-center justify-between relative z-10">
        <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
          {label}
        </span>
        <div 
          className="w-10 h-10 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105"
          style={{ background: `${color}10`, color: color }}
        >
          <Icon size={20} strokeWidth={2} />
        </div>
      </div>
      <div className="relative z-10">
        <div className="text-[36px] font-black text-[var(--text-primary)] tracking-tighter leading-none mb-1">
          {value}
        </div>
        <div className="text-[12px] text-[var(--text-secondary)] font-medium">
          {sub}
        </div>
      </div>
    </div>
  );
}

// ── Quick Action (Rediseñado Sleek) ──────────────────────────────────────────

function QuickAction({ label, sub, href, icon: Icon, color }: {
  label: string; sub: string; href: string; icon: React.ElementType; color: string;
}) {
  return (
    <Link href={href} className="block no-underline group">
      <div className="bg-[var(--bg-surface)] rounded-2xl p-4 flex items-center gap-4 border border-[var(--border-subtle)] transition-all duration-300 hover:shadow-md hover:border-[var(--border-default)]">
        <div 
          className="w-11 h-11 rounded-[14px] shrink-0 flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
          style={{ background: `${color}10`, color: color }}
        >
          <Icon size={20} strokeWidth={2} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-bold text-[var(--text-primary)] leading-tight mb-0.5 group-hover:text-[var(--accent)] transition-colors">
            {label}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">{sub}</div>
        </div>
        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text-muted)] group-hover:bg-[var(--accent)] group-hover:text-white transition-colors">
          <ArrowRight size={14} />
        </div>
      </div>
    </Link>
  );
}

// ── Página Principal ─────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user, sesion, loading: authLoading } = useAuth();
  const { proyectosActivos, proyectosEnEstudio, presupuestoTotal, avancePromedio, topProyectos, alertasPlazos, loading } = useDashboardData();
  const { ingresosRealesMes, pendienteCobro, facturasVencidasCount, loading: loadingFinanzas } = useFinanzasDashboard();
  const { rdiAbiertas, ncrPendientes } = useRiesgosKPIs();

  const fecha = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });

  if (loading || authLoading || loadingFinanzas) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={28} className="text-[var(--text-muted)] animate-spin" />
      </div>
    );
  }

  if (!sesion?.organizationId) {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    return (
      <div className="flex items-center justify-center min-h-[70vh] p-6">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-12 max-w-[420px] text-center flex flex-col items-center rounded-3xl shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-[var(--accent)]/10 flex items-center justify-center mb-6">
            <Building2 size={28} className="text-[var(--accent)]" />
          </div>
          <h1 className="text-2xl font-black text-[var(--text-primary)] mb-3 tracking-tight">
            {isGuest ? 'Modo Demo' : 'Configura tu empresa'}
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mb-8">
            {isGuest
              ? 'Estás usando ObraPro sin cuenta. Crea tu cuenta para guardar proyectos y acceder al ERP completo.'
              : 'Tu cuenta no tiene empresa asociada. Crea tu primer proyecto para comenzar.'}
          </p>
          <Link href="/dashboard/proyectos/nuevo" 
            className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--accent)] hover:bg-orange-600 text-white rounded-full font-bold text-[13px] transition-colors"
          >
            Crear primer proyecto <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
  }

  const horaActual = new Date().getHours();
  let saludo = "Buenos días";
  if (horaActual >= 12 && horaActual < 20) {
    saludo = "Buenas tardes";
  } else if (horaActual >= 20 || horaActual < 5) {
    saludo = "Buenas noches";
  }

  const nombreUsuario = user?.displayName?.split(' ')[0] || 'Operador';

  return (
    <div className="px-4 py-6 sm:px-6 md:px-12 md:py-10 pb-20 max-w-[1600px] mx-auto space-y-8">
      
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="flex flex-wrap items-end justify-between gap-5"
      >
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.2em]">
              Centro Operacional Conectado
            </span>
          </div>
          <h1 className="text-[clamp(1.75rem,6vw,3.5rem)] font-black text-[var(--text-primary)] tracking-tight leading-none mb-4">
            {saludo},{' '}
            <span className="italic font-normal text-[var(--accent)] font-serif">{nombreUsuario}</span>
          </h1>
          <p className="text-[11px] text-[var(--text-muted)] font-bold uppercase tracking-[0.16em]">
            {fecha}
          </p>
        </div>
        <Link href="/dashboard/proyectos/nuevo" 
          className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--primary)] text-white rounded-full font-bold text-[13px] shadow-[0_4px_16px_rgba(45,107,228,0.3)] transition-transform hover:scale-105"
        >
          <Plus size={16} /> Nuevo Proyecto
        </Link>
      </motion.div>

      {/* ── Primeros pasos ─────────────────────────────────────────────── */}
      {!loading && proyectosActivos === 0 && topProyectos.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-3xl p-8 md:p-10"
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-[0.2em]">
              Primeros pasos
            </span>
          </div>
          <h2 className="text-2xl font-black text-[var(--text-primary)] mb-2 tracking-tight">
            Aún no tienes obras. Así funciona ObraPro:
          </h2>
          <p className="text-[13.5px] text-[var(--text-secondary)] mb-8 max-w-[660px] leading-relaxed">
            Creas la obra una vez y el sistema la lleva de punta a punta: cubicas,
            el presupuesto se arma con cierre NCh 1156, el programa se genera desde
            las partidas y exportas la propuesta lista para el mandante.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[
              { n: '1', t: 'Cubicación',  d: 'Partidas y cantidades trazables, con catálogo.', icon: HardHat },
              { n: '2', t: 'Presupuesto', d: 'APU + cierre NCh 1156 (CD, GG, imprevistos, utilidad, IVA).', icon: DollarSign },
              { n: '3', t: 'Programación', d: 'Las partidas se vuelven tareas del Gantt con ruta crítica.', icon: CalendarDays },
              { n: '4', t: 'Propuesta',   d: 'Exportas el presupuesto y el programa en PDF.', icon: FileText },
            ].map((p) => (
              <div key={p.n} className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-9 h-9 rounded-[10px] bg-[var(--primary-muted)] flex items-center justify-center">
                    <p.icon size={18} className="text-[var(--primary)]" />
                  </div>
                  <span className="text-2xl font-black text-[var(--border-default)] leading-none">{p.n}</span>
                </div>
                <div className="text-[13px] font-bold text-[var(--text-primary)] mb-1.5">{p.t}</div>
                <div className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">{p.d}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <Link href="/dashboard/proyectos/nuevo" className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--accent)] text-white rounded-full font-bold text-[13.5px] transition-transform hover:scale-105">
              <Plus size={16} /> Crear mi primera obra <ArrowRight size={15} />
            </Link>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Los pasos 1 a 4 aparecen en el menú al entrar a la obra.
            </span>
          </div>
        </motion.div>
      )}

      {/* ── Alerta DOM ──────────────────────────────────────────────────── */}
      {alertasPlazos.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="bg-[var(--accent)]/5 border border-[var(--accent)]/20 rounded-3xl p-5 md:p-6 flex items-start gap-4"
        >
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent)] flex items-center justify-center shrink-0">
            <AlertTriangle size={20} className="text-white" />
          </div>
          <div>
            <div className="text-[13px] font-bold text-[var(--accent)] mb-2">
              Plazos DOM próximos (Ley 21.718)
            </div>
            <div className="flex flex-wrap gap-2">
              {alertasPlazos.map((a, i) => (
                <Link key={i} href={`/dashboard/proyectos/${a.proyectoId}`} 
                  className="text-[12px] font-bold text-[var(--accent)] bg-[var(--accent)]/10 px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 transition-colors hover:bg-[var(--accent)]/20"
                >
                  {a.nombre} — {a.diasRestantes}d <ArrowUpRight size={12} />
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Grid Principal (Elite B2B Layout) ────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.15 }}
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start"
      >
        
        {/* ── ROW 1: Resumen Ejecutivo (KPIs) ── */}
        <div className="lg:col-span-3">
          <BentoGrid className="grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
            <BentoGridItem>
              <KPIBento label="Portafolio" value={fmtM(presupuestoTotal)} sub="Presupuesto activos" color="#10b981" icon={DollarSign} />
            </BentoGridItem>
            <BentoGridItem>
              <KPIBento label="Obras Activas" value={proyectosActivos} sub={`${proyectosEnEstudio} en estudio`} color="#3b82f6" icon={FolderKanban} />
            </BentoGridItem>
            <BentoGridItem>
              <KPIBento label="Avance Global" value={`${avancePromedio.toFixed(1)}%`} sub="Curva S consolidada" color="#8b5cf6" icon={TrendingUp} />
            </BentoGridItem>
          </BentoGrid>
        </div>

        {/* ── ROW 2: El Núcleo (Finanzas y Operaciones) ── */}
        <div className="lg:col-span-2 flex flex-col h-full gap-6">
          <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] overflow-hidden shadow-sm flex-1">
            <FinancialSnapshotWidget />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* CxC */}
            <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] p-8 flex flex-col justify-between shadow-sm">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <div className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-2">
                    Cuentas por Cobrar
                  </div>
                  <div className="text-4xl font-black text-[var(--text-primary)] tracking-tighter leading-none">
                    {fmtM(pendienteCobro)}
                  </div>
                </div>
                <Link href="/dashboard/finanzas/cxc" className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center transition-all hover:bg-emerald-500 hover:text-white shrink-0">
                  <ArrowUpRight size={18} />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[var(--bg-base)] p-4 rounded-2xl border border-[var(--border-subtle)]">
                  <div className="text-[9px] text-[var(--text-muted)] font-bold uppercase tracking-widest mb-1">Mes</div>
                  <div className="text-lg font-black text-[var(--text-primary)]">{fmtM(ingresosRealesMes)}</div>
                </div>
                <div className={cn("p-4 rounded-2xl border", facturasVencidasCount > 0 ? 'bg-rose-500/10 border-rose-500/20' : 'bg-[var(--bg-base)] border-[var(--border-subtle)]')}>
                  <div className={cn("text-[9px] font-bold uppercase tracking-widest mb-1", facturasVencidasCount > 0 ? 'text-rose-500' : 'text-[var(--text-muted)]')}>
                    {facturasVencidasCount > 0 ? 'Vencidas !' : 'Vencim.'}
                  </div>
                  <div className={cn("text-lg font-black", facturasVencidasCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-primary)]')}>
                    {facturasVencidasCount}
                  </div>
                </div>
              </div>
            </div>

            {/* Riesgos */}
            <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] p-8 flex flex-col justify-between shadow-sm">
              <div>
                <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-4">
                  Control de Riesgos
                </div>
                <div className="flex flex-col gap-3">
                  {[
                    { label: 'RDI Abiertas', value: rdiAbiertas, icon: ShieldAlert, alertColor: 'text-rose-500', alertBg: 'bg-rose-500/10', alertBorder: 'border-rose-500/20' },
                    { label: 'NCR Pendientes', value: ncrPendientes, icon: ClipboardX, alertColor: 'text-amber-500', alertBg: 'bg-amber-500/10', alertBorder: 'border-amber-500/20' },
                  ].map(r => {
                    const hasAlert = r.value > 0;
                    return (
                      <div key={r.label}
                        className={cn(
                          "flex items-center justify-between p-4 rounded-2xl border transition-colors",
                          hasAlert ? `${r.alertBg} ${r.alertBorder}` : "bg-[var(--bg-base)] border-[var(--border-subtle)]"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center border", hasAlert ? `${r.alertColor} ${r.alertBg} ${r.alertBorder}` : "text-[var(--text-muted)] bg-[var(--bg-subtle)] border-[var(--border-subtle)]")}>
                            <r.icon size={16} />
                          </div>
                          <span className="text-[12px] font-bold text-[var(--text-primary)]">{r.label}</span>
                        </div>
                        <span className={cn("text-lg font-black", hasAlert ? r.alertColor : "text-[var(--text-muted)]")}>
                          {r.value}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── ROW 3: Sidebar Derecha (Proyectos y Accesos) ── */}
        <div className="lg:col-span-1 flex flex-col gap-6">
          
          <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] p-6 shadow-sm flex-1">
            <div className="flex items-center justify-between mb-5">
              <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">
                Tus Proyectos
              </div>
              <Link href="/dashboard/proyectos" className="text-[10px] font-bold text-[var(--accent)] hover:underline">
                Ver todos
              </Link>
            </div>

            {topProyectos.length === 0 ? (
              <div className="text-center opacity-50 py-10 flex flex-col items-center justify-center h-full">
                <Building2 size={28} className="text-[var(--text-secondary)] mb-3" />
                <div className="text-[12px] font-bold text-[var(--text-primary)]">Sin proyectos</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">Crea uno para ver el progreso.</div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {topProyectos.slice(0, 5).map(p => (
                  <Link key={p.id} href={`/dashboard/proyectos/${p.id}/resumen`} className="block no-underline group">
                    <div className="p-4 bg-[var(--bg-base)] rounded-2xl border border-transparent transition-all duration-300 hover:border-[var(--border-default)] hover:bg-[var(--bg-surface)] hover:shadow-sm">
                      <div className="flex justify-between items-start mb-2">
                        <div className="text-[12px] font-bold text-[var(--text-primary)] leading-tight max-w-[85%] group-hover:text-[var(--accent)] transition-colors">
                          {p.nombre}
                        </div>
                        <ArrowUpRight size={14} className="text-[var(--text-muted)] opacity-0 -translate-y-1 translate-x-1 group-hover:opacity-100 group-hover:translate-y-0 group-hover:translate-x-0 transition-all" />
                      </div>
                      <div className="flex justify-between items-end">
                        <div className="flex-1 mr-4">
                          <div className="w-full h-1 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                            <div className="h-full bg-[var(--accent)] rounded-full transition-all duration-500" style={{ width: `${Math.min(p.avance, 100)}%` }} />
                          </div>
                        </div>
                        <div className="text-[10px] font-black text-[var(--text-primary)] leading-none">
                          {p.avance.toFixed(0)}%
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-subtle)] p-6 shadow-sm">
            <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-4">
              Accesos Rápidos
            </div>
            <div className="flex flex-col gap-2">
              <QuickAction label="RRHH / Remun."  sub="Previred y F30-1"      href="/dashboard/rrhh/previred-mutual"          icon={Users}        color="#8b5cf6" />
              <QuickAction label="Gantt"          sub="Avance físico"         href="/dashboard/proyectos"                     icon={CalendarDays} color="#059669" />
              <QuickAction label="Licitaciones"   sub="CDE y propuestas"      href="/dashboard/licitaciones-estudios"         icon={FileText}     color="#3b82f6" />
              <QuickAction label="Órdenes Compra" sub="Abastecimiento"        href="/dashboard/abastecimiento/ordenes-compra" icon={ShoppingCart} color="#f97316" />
            </div>
          </div>

        </div>
      </motion.div>

      {/* ── ROW 4: Compliance y Salud (Secundarios) ── */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.3 }}
        className="pt-6 border-t border-[var(--border-subtle)] mt-8"
      >
        <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest mb-6 px-2">
          Monitor de Cumplimiento
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <HealthStatusWidget />
          </div>
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <ComplianceScoreWidget />
          </div>
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <RRHHSemaphoreWidget />
          </div>
          <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <EnterpriseExportWidget />
          </div>
        </div>
      </motion.div>

    </div>
  );
}
