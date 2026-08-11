'use client';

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

const fmt  = (n: number) =>
  new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n);
const fmtM = (n: number) => {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000)     return `$${(n / 1_000_000).toFixed(1)}M`;
  return fmt(n);
};

// ── KPI Bento ────────────────────────────────────────────────────────────────

function KPIBento({ label, value, sub, color, icon: Icon }: {
  label: string; value: string | number; sub: string;
  color: string; icon: React.ElementType;
}) {
  return (
    <div className="relative bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 flex flex-col justify-between gap-4 overflow-hidden transition-all duration-300 hover:border-[var(--border-focus)]">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em]">
          {label}
        </span>
        <div 
          className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors"
          style={{ background: `${color}15`, color: color }}
        >
          <Icon size={18} strokeWidth={2} />
        </div>
      </div>
      <div>
        <div className="text-[32px] font-black text-[var(--text-primary)] tracking-tight leading-tight">
          {value}
        </div>
        <div className="text-xs text-[var(--text-secondary)] mt-1 font-medium">
          {sub}
        </div>
      </div>
    </div>
  );
}

// ── Quick Action ──────────────────────────────────────────────────────────────

function QuickAction({ label, sub, href, icon: Icon, color }: {
  label: string; sub: string; href: string; icon: React.ElementType; color: string;
}) {
  return (
    <Link href={href} className="block no-underline group">
      <div className="bg-[var(--bg-elevated)] rounded-2xl p-4 flex items-center gap-4 border border-[var(--border-subtle)] transition-all duration-200 hover:bg-[var(--bg-surface)] hover:border-[var(--border-focus)]">
        <div 
          className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center transition-transform group-hover:scale-105"
          style={{ background: `${color}12`, color: color }}
        >
          <Icon size={18} strokeWidth={2} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-bold text-[var(--text-primary)] leading-snug">{label}</div>
          <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{sub}</div>
        </div>
        <ArrowRight size={16} className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />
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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <Loader2 size={28} color="var(--text-muted)" style={{ animation: 'spin 1s linear infinite' }} />
      </div>
    );
  }

  if (!sesion?.organizationId) {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    return (
      <div className="flex items-center justify-center min-h-[70vh] p-6">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-12 max-w-[420px] text-center flex flex-col items-center rounded-2xl shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mb-6">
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
    <div style={{ padding: '40px 48px', maxWidth: '1600px', margin: '0 auto', paddingBottom: '80px' }}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        style={{ marginBottom: '48px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }} />
            <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.18em' }}>
              Centro Operacional Conectado
            </span>
          </div>
          <h1 style={{ fontSize: 'clamp(36px,5vw,64px)', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-0.03em', lineHeight: 1.05, margin: 0 }}>
            {saludo},{' '}
            <span style={{ fontStyle: 'italic', fontWeight: 400, color: '#FF6B00', fontFamily: 'Georgia, serif' }}>{nombreUsuario}</span>
          </h1>
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '16px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.16em' }}>
            {fecha}
          </p>
        </div>
        <Link href="/dashboard/proyectos/nuevo" style={{
          display: 'inline-flex', alignItems: 'center', gap: '8px',
          padding: '12px 22px', background: 'var(--primary)', color: '#fff',
          borderRadius: '999px', fontWeight: 700, fontSize: '13px', textDecoration: 'none',
          boxShadow: '0 4px 16px rgba(45,107,228,0.3)',
        }}>
          <Plus size={16} /> Nuevo Proyecto
        </Link>
      </motion.div>

      {/* ── Primeros pasos ───────────────────────────────────────────────
          Aparece cuando todavía no hay obras. Antes, un usuario nuevo entraba
          y veía solo KPIs en cero y "Sin proyectos activos": nada le decía
          por dónde empezar ni cómo funciona el ERP. Esta guía enseña el flujo
          real de ObraPro (crear obra → cubicar → presupuestar → programar →
          exportar propuesta) y se retira sola al crear la primera obra. */}
      {!loading && proyectosActivos === 0 && topProyectos.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          style={{
            marginBottom: '32px', background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)', borderRadius: '24px',
            padding: '32px 34px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--accent)' }} />
            <span style={{ fontSize: '10px', fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.18em' }}>
              Primeros pasos
            </span>
          </div>
          <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
            Aún no tienes obras. Así funciona ObraPro:
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '0 0 26px', maxWidth: '660px', lineHeight: 1.6 }}>
            Creas la obra una vez y el sistema la lleva de punta a punta: cubicas,
            el presupuesto se arma con cierre NCh 1156, el programa se genera desde
            las partidas y exportas la propuesta lista para el mandante.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px', marginBottom: '26px' }}>
            {[
              { n: '1', t: 'Cubicación',  d: 'Partidas y cantidades trazables, con catálogo.', icon: HardHat },
              { n: '2', t: 'Presupuesto', d: 'APU + cierre NCh 1156 (CD, GG, imprevistos, utilidad, IVA).', icon: DollarSign },
              { n: '3', t: 'Programación', d: 'Las partidas se vuelven tareas del Gantt con ruta crítica.', icon: CalendarDays },
              { n: '4', t: 'Propuesta',   d: 'Exportas el presupuesto y el programa en PDF.', icon: FileText },
            ].map((p) => (
              <div key={p.n} style={{
                background: 'var(--bg-base)', border: '1px solid var(--border-subtle)',
                borderRadius: '16px', padding: '18px 18px 20px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div style={{
                    width: '34px', height: '34px', borderRadius: '10px',
                    background: 'var(--primary-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <p.icon size={16} color="var(--primary)" />
                  </div>
                  <span style={{ fontSize: '20px', fontWeight: 900, color: 'var(--border-default)', lineHeight: 1 }}>{p.n}</span>
                </div>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '5px' }}>{p.t}</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', lineHeight: 1.5 }}>{p.d}</div>
              </div>
            ))}
          </div>

          <Link href="/dashboard/proyectos/nuevo" style={{
            display: 'inline-flex', alignItems: 'center', gap: '8px',
            padding: '13px 24px', background: 'var(--accent)', color: '#fff',
            borderRadius: '999px', fontWeight: 800, fontSize: '13.5px', textDecoration: 'none',
          }}>
            <Plus size={16} /> Crear mi primera obra <ArrowRight size={15} />
          </Link>
          <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginLeft: '14px' }}>
            Los pasos 1 a 4 aparecen en el menú al entrar a la obra.
          </span>
        </motion.div>
      )}

      {/* ── Alerta DOM ──────────────────────────────────────────────────── */}
      {alertasPlazos.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          style={{
            marginBottom: '32px', background: 'rgba(255,107,43,0.08)',
            border: '1px solid rgba(255,107,43,0.28)', borderRadius: '20px',
            padding: '20px 24px', display: 'flex', alignItems: 'flex-start', gap: '16px',
          }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <AlertTriangle size={20} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--accent)', marginBottom: '8px' }}>
              Plazos DOM próximos (Ley 21.718)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {alertasPlazos.map((a, i) => (
                <Link key={i} href={`/dashboard/proyectos/${a.proyectoId}`} style={{
                  fontSize: '12px', fontWeight: 700, color: 'var(--accent)',
                  background: 'rgba(255,107,43,0.1)', padding: '4px 12px',
                  borderRadius: '999px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px',
                }}>
                  {a.nombre} — {a.diasRestantes}d <ArrowUpRight size={12} />
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Grid Principal ───────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.15 }}
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 380px', gap: '20px', alignItems: 'start' }}>

        {/* ── Columna izquierda x3 ── */}
        <div style={{ gridColumn: '1 / 4', display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* KPI Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
            <KPIBento label="Portafolio" value={fmtM(presupuestoTotal)} sub="Presupuesto activos" color="#059669" icon={DollarSign} />
            <KPIBento label="Proyectos Activos" value={proyectosActivos} sub={`${proyectosEnEstudio} en estudio`} color="var(--primary)" icon={FolderKanban} />
            <KPIBento label="Avance Promedio" value={`${avancePromedio.toFixed(1)}%`} sub="Curva S global" color="#8b5cf6" icon={TrendingUp} />
          </div>

          {/* ── Executive WOW Widgets (NUEVO BENTO GRID) ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <FinancialSnapshotWidget />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <HealthStatusWidget />
            <ComplianceScoreWidget />
            <RRHHSemaphoreWidget />
            <EnterpriseExportWidget />
          </div>
          {/* ──────────────────────────────────────────────── */}

          {/* CxC + Riesgos Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px' }}>

            {/* CxC */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 relative overflow-hidden flex flex-col justify-between">
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-[0.14em] mb-2">
                    Cuentas por Cobrar
                  </div>
                  <div className="text-[40px] font-black text-[var(--text-primary)] tracking-tight leading-tight">
                    {fmtM(pendienteCobro)}
                  </div>
                </div>
                <Link href="/dashboard/finanzas/cxc" className="w-12 h-12 rounded-xl bg-[var(--accent)] flex items-center justify-center transition-transform hover:scale-105">
                  <ArrowUpRight size={22} className="text-white" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-6">
                <div className="bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
                  <div className="text-[10px] text-[var(--text-muted)] font-bold mb-1">Facturas (Mes)</div>
                  <div className="text-lg font-black text-[var(--text-primary)]">{fmtM(ingresosRealesMes)}</div>
                </div>
                <div className={`p-4 rounded-xl border ${facturasVencidasCount > 0 ? 'bg-red-500/10 border-red-500/20' : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)]'}`}>
                  <div className={`text-[10px] font-bold mb-1 ${facturasVencidasCount > 0 ? 'text-red-500' : 'text-[var(--text-muted)]'}`}>
                    {facturasVencidasCount > 0 ? 'Vencidas !' : 'Vencimientos'}
                  </div>
                  <div className={`text-lg font-black ${facturasVencidasCount > 0 ? 'text-red-500' : 'text-[var(--text-primary)]'}`}>
                    {facturasVencidasCount}
                  </div>
                </div>
              </div>
            </div>

            {/* Riesgos — sin links hasta que existan las rutas */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 flex flex-col gap-4">
              <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em]">
                Control de Riesgos
              </div>
              {[
                { label: 'RDI Abiertas', value: rdiAbiertas, icon: ShieldAlert, alertColor: '#ef4444' },
                { label: 'NCR Pendientes', value: ncrPendientes, icon: ClipboardX, alertColor: '#f59e0b' },
              ].map(r => {
                const hasAlert = r.value > 0;
                return (
                  <div key={r.label} 
                    className="flex items-center justify-between p-3.5 bg-[var(--bg-elevated)] border rounded-xl"
                    style={{ borderColor: hasAlert ? `${r.alertColor}30` : 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-2 h-2 rounded-full" style={{ background: hasAlert ? r.alertColor : '#10b981' }} />
                      <span className="text-[13px] font-bold text-[var(--text-primary)]">{r.label}</span>
                    </div>
                    <span className="text-base font-black" style={{ color: hasAlert ? r.alertColor : 'var(--text-primary)' }}>
                      {r.value}
                    </span>
                  </div>
                );
              })}
              <div className="text-[10px] text-[var(--text-muted)] text-center mt-1">
                Módulo de control en desarrollo
              </div>
            </div>
          </div>

          {/* Módulos Globales */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6">
            <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] mb-4">
              Módulos del Sistema
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Abastecimiento', sub: 'OC y Proveedores', href: '/dashboard/abastecimiento/ordenes-compra', color: '#f97316' },
                { label: 'Licitaciones',   sub: 'CDE y Propuestas',  href: '/dashboard/licitacion',               color: 'var(--primary)' },
                { label: 'Finanzas',       sub: 'CxC / CxP / Flujo', href: '/dashboard/finanzas/cxc',             color: '#10b981' },
                { label: 'RRHH',           sub: 'Nómina y Personal',       href: '/dashboard/rrhh',        color: '#8b5cf6' },
              ].map(m => (
                <Link key={m.href} href={m.href} className="no-underline group">
                  <div 
                    className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-4 text-center transition-all duration-200 group-hover:-translate-y-0.5"
                  >
                    <div className="text-[13px] font-bold text-[var(--text-primary)] mb-1 group-hover:text-[var(--text-primary)]">{m.label}</div>
                    <div className="text-[10px] text-[var(--text-secondary)]">{m.sub}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* ── Columna Derecha ── */}
        <div className="flex flex-col gap-5">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6">
            <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em] mb-4">
              Accesos Rápidos
            </div>
            <div className="flex flex-col gap-3">
              <QuickAction label="RRHH / Remuneraciones"  sub="Control Previred y F30-1"          href="/dashboard/rrhh/previred-mutual"        icon={Users}        color="#8b5cf6" />
              <QuickAction label="Programación (Gantt)"   sub="Avance físico"              href="/dashboard/proyectos"                   icon={CalendarDays} color="#059669" />
              <QuickAction label="Licitaciones / CDE"     sub="Documentos y propuestas"    href="/dashboard/licitacion"                  icon={FileText}     color="var(--primary)" />
              <QuickAction label="Órdenes de Compra"      sub="Abastecimiento"             href="/dashboard/abastecimiento/ordenes-compra" icon={ShoppingCart} color="#f97316" />
            </div>
          </div>

          {/* Top proyectos por presupuesto — de cualquier fase (no solo
              "ejecución"). Antes decía "Obras Activas", lo que contradecía
              al KPI "Proyectos Activos" de más arriba cuando los proyectos
              con mayor presupuesto estaban en estudio/licitación: mostraba
              obras aquí mientras el KPI decía 0 activas, sin explicación. */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.12em]">
                Tus Proyectos
              </div>
              <Link href="/dashboard/proyectos" className="text-[10px] font-bold text-[var(--accent)] bg-[var(--accent)]/10 px-3 py-1 rounded-full no-underline transition-colors hover:bg-[var(--accent)]/20">
                Ver todas
              </Link>
            </div>

            {topProyectos.length === 0 ? (
              <div className="text-center opacity-50 p-6 flex flex-col items-center">
                <Building2 size={32} className="text-[var(--text-secondary)] mb-3" />
                <div className="text-[13px] font-bold text-[var(--text-primary)]">Sin proyectos</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">Crea uno para ver el progreso aquí.</div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {topProyectos.slice(0, 4).map(p => (
                  <Link key={p.id} href={`/dashboard/proyectos/${p.id}/resumen`} className="block no-underline group">
                    <div className="p-4 bg-[var(--bg-elevated)] rounded-xl border border-[var(--border-subtle)] transition-colors group-hover:border-[var(--border-default)] group-hover:bg-[var(--bg-surface)]">
                      <div className="flex justify-between items-start mb-3">
                        <div className="text-[13px] font-bold text-[var(--text-primary)] leading-snug max-w-[85%]">
                          {p.nombre}
                        </div>
                        <ArrowUpRight size={14} className="text-[var(--text-muted)] shrink-0 mt-0.5 group-hover:text-[var(--text-primary)] transition-colors" />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-[var(--text-muted)] mb-1.5 font-bold">
                          <span>AVANCE</span>
                          <span className="text-[var(--text-primary)] font-black tracking-tight">{p.avance.toFixed(0)}%</span>
                        </div>
                        <div className="w-full h-1 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-[var(--accent)] rounded-full transition-all duration-500 ease-out"
                            style={{ width: `${Math.min(p.avance, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
