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
  Users, CalendarDays, HardHat, Cpu, FileText, Loader2,
  ShieldAlert, ClipboardX,
} from 'lucide-react';
import Link from 'next/link';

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
    <div style={{
      position: 'relative', background: 'var(--bg-surface)',
      border: '1px solid var(--border-default)', borderRadius: '24px',
      padding: '24px', display: 'flex', flexDirection: 'column',
      justifyContent: 'space-between', gap: '16px', overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute', top: '-40px', right: '-40px',
        width: '128px', height: '128px', borderRadius: '50%',
        background: color, opacity: 0.08, filter: 'blur(50px)', pointerEvents: 'none',
      }} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
          {label}
        </span>
        <div style={{ width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${color}20` }}>
          <Icon size={16} color={color} />
        </div>
      </div>
      <div>
        <div style={{ fontSize: '32px', fontWeight: 900, color: 'var(--text-primary)', fontFamily: 'var(--font-jetbrains, monospace)', letterSpacing: '-0.03em', lineHeight: 1.1 }}>
          {value}
        </div>
        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px', fontWeight: 500 }}>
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
    <Link href={href} style={{ textDecoration: 'none', display: 'block' }}>
      <div style={{
        background: 'var(--bg-elevated)', borderRadius: '18px',
        padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '14px',
        border: '1px solid var(--border-subtle)', transition: 'border-color 0.15s',
        cursor: 'pointer',
      }}
        onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor = color + '50'}
        onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-subtle)'}
      >
        <div style={{ width: '42px', height: '42px', borderRadius: '12px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${color}18` }}>
          <Icon size={20} color={color} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>{label}</div>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>{sub}</div>
        </div>
        <ArrowRight size={14} color="var(--text-muted)" />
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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '70vh', padding: '24px' }}>
        <div style={{
          background: 'var(--bg-surface)', border: '1px solid var(--border-default)',
          padding: '48px', maxWidth: '420px', textAlign: 'center',
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          borderRadius: '32px',
        }}>
          <div style={{ width: '72px', height: '72px', borderRadius: '20px', background: 'rgba(255,107,43,0.1)', border: '1px solid rgba(255,107,43,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '28px' }}>
            <Building2 size={32} color="var(--accent)" />
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 900, color: 'var(--text-primary)', marginBottom: '12px', letterSpacing: '-0.02em' }}>
            {isGuest ? 'Modo Demo' : 'Configura tu empresa'}
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '28px' }}>
            {isGuest
              ? 'Estás usando ObraPro sin cuenta. Crea tu cuenta para guardar proyectos y acceder al ERP completo.'
              : 'Tu cuenta no tiene empresa asociada. Crea tu primer proyecto para comenzar.'}
          </p>
          <Link href="/dashboard/proyectos/nuevo" style={{
            display: 'inline-flex', alignItems: 'center', gap: '8px',
            padding: '12px 28px', background: 'var(--accent)', color: '#fff',
            borderRadius: '999px', fontWeight: 700, fontSize: '13px', textDecoration: 'none',
          }}>
            Crear primer proyecto <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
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
            Buenos días,{' '}
            <span style={{ fontStyle: 'italic', fontWeight: 400, color: 'var(--accent)', fontFamily: 'Georgia, serif' }}>{nombreUsuario}</span>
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

          {/* CxC + Riesgos Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px' }}>

            {/* CxC */}
            <div style={{
              background: 'var(--bg-surface)', border: '1px solid var(--border-default)',
              borderRadius: '24px', padding: '28px', position: 'relative', overflow: 'hidden',
            }}>
              <div style={{ position: 'absolute', top: 0, right: 0, width: '200px', height: '200px', background: 'var(--accent)', opacity: 0.06, filter: 'blur(60px)', borderRadius: '50%', pointerEvents: 'none' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative' }}>
                <div>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: '8px' }}>
                    Cuentas por Cobrar
                  </div>
                  <div style={{ fontSize: '40px', fontWeight: 900, color: 'var(--text-primary)', fontFamily: 'var(--font-jetbrains, monospace)', letterSpacing: '-0.03em', lineHeight: 1.1 }}>
                    {fmtM(pendienteCobro)}
                  </div>
                </div>
                <Link href="/dashboard/finanzas/cxc" style={{
                  width: '48px', height: '48px', borderRadius: '14px', background: 'var(--accent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none',
                  boxShadow: '0 0 24px rgba(255,107,43,0.35)',
                }}>
                  <ArrowUpRight size={22} color="#fff" />
                </Link>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '28px', position: 'relative' }}>
                <div style={{ background: 'var(--bg-elevated)', padding: '16px', borderRadius: '16px', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '4px' }}>Facturas (Mes)</div>
                  <div style={{ fontSize: '18px', fontWeight: 900, color: 'var(--text-primary)', fontFamily: 'monospace' }}>{fmtM(ingresosRealesMes)}</div>
                </div>
                <div style={{
                  padding: '16px', borderRadius: '16px', border: '1px solid',
                  background: facturasVencidasCount > 0 ? 'rgba(239,68,68,0.08)' : 'var(--bg-elevated)',
                  borderColor: facturasVencidasCount > 0 ? 'rgba(239,68,68,0.25)' : 'var(--border-subtle)',
                }}>
                  <div style={{ fontSize: '10px', fontWeight: 600, marginBottom: '4px', color: facturasVencidasCount > 0 ? '#ef4444' : 'var(--text-muted)' }}>
                    {facturasVencidasCount > 0 ? 'Vencidas !' : 'Vencimientos'}
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: 900, fontFamily: 'monospace', color: facturasVencidasCount > 0 ? '#ef4444' : 'var(--text-primary)' }}>
                    {facturasVencidasCount}
                  </div>
                </div>
              </div>
            </div>

            {/* Riesgos — sin links hasta que existan las rutas */}
            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
                Control de Riesgos
              </div>
              {[
                { label: 'RDI Abiertas', value: rdiAbiertas, icon: ShieldAlert, alertColor: '#ef4444' },
                { label: 'NCR Pendientes', value: ncrPendientes, icon: ClipboardX, alertColor: '#f59e0b' },
              ].map(r => {
                const hasAlert = r.value > 0;
                return (
                  <div key={r.label} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '14px 16px', background: 'var(--bg-elevated)',
                    border: '1px solid', borderColor: hasAlert ? `${r.alertColor}30` : 'var(--border-subtle)',
                    borderRadius: '14px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: hasAlert ? r.alertColor : '#10b981', boxShadow: hasAlert ? `0 0 6px ${r.alertColor}` : 'none' }} />
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{r.label}</span>
                    </div>
                    <span style={{ fontSize: '16px', fontWeight: 900, fontFamily: 'monospace', color: hasAlert ? r.alertColor : 'var(--text-primary)' }}>
                      {r.value}
                    </span>
                  </div>
                );
              })}
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '4px' }}>
                Módulo de control en desarrollo
              </div>
            </div>
          </div>

          {/* Módulos Globales */}
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: '24px', padding: '24px' }}>
            <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: '16px' }}>
              Módulos del Sistema
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
              {[
                { label: 'Abastecimiento', sub: 'OC y Proveedores', href: '/dashboard/abastecimiento/ordenes-compra', color: '#f97316' },
                { label: 'Licitaciones',   sub: 'CDE y Propuestas',  href: '/dashboard/licitacion',               color: 'var(--primary)' },
                { label: 'Finanzas',       sub: 'CxC / CxP / Flujo', href: '/dashboard/finanzas/cxc',             color: '#10b981' },
                { label: 'RRHH',           sub: 'Trabajadores',       href: '/dashboard/rrhh/trabajadores',        color: '#8b5cf6' },
              ].map(m => (
                <Link key={m.href} href={m.href} style={{ textDecoration: 'none' }}>
                  <div style={{
                    background: 'var(--bg-elevated)', borderRadius: '16px', padding: '16px',
                    border: '1px solid var(--border-subtle)', textAlign: 'center',
                    transition: 'border-color 0.15s, transform 0.15s',
                  }}
                    onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor = m.color; (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-subtle)'; (e.currentTarget as HTMLDivElement).style.transform = 'none'; }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '3px' }}>{m.label}</div>
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{m.sub}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* ── Columna Derecha ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* Flujos de Trabajo */}
          <div>
            <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: '12px', padding: '0 4px' }}>
              Flujos de Trabajo
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <QuickAction label="Control de Asistencia"  sub="Registro de trabajadores"  href="/dashboard/rrhh/trabajadores"    icon={Users}       color="var(--accent)" />
              <QuickAction label="Programación de Obra"   sub="Gantt y ruta crítica"       href="/dashboard/programacion"        icon={CalendarDays} color="var(--accent)" />
              <QuickAction label="Análisis de Precios"    sub="Selecciona un proyecto"     href="/dashboard/proyectos"           icon={HardHat}      color="var(--accent)" />
              <QuickAction label="Copiloto IA"            sub="Selecciona un proyecto"     href="/dashboard/proyectos"           icon={Cpu}          color="#8b5cf6" />
              <QuickAction label="Licitaciones / CDE"     sub="Documentos y propuestas"    href="/dashboard/licitacion"          icon={FileText}     color="var(--primary)" />
              <QuickAction label="Órdenes de Compra"      sub="Abastecimiento"             href="/dashboard/abastecimiento/ordenes-compra" icon={ShoppingCart} color="#f97316" />
            </div>
          </div>

          {/* Obras Activas */}
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: '24px', padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
                Obras Activas
              </div>
              <Link href="/dashboard/proyectos" style={{
                fontSize: '10px', fontWeight: 800, color: 'var(--accent)',
                background: 'rgba(255,107,43,0.1)', padding: '4px 12px',
                borderRadius: '999px', textDecoration: 'none',
              }}>
                Ver todas
              </Link>
            </div>

            {topProyectos.length === 0 ? (
              <div style={{ textAlign: 'center', opacity: 0.5, padding: '24px' }}>
                <Building2 size={32} color="var(--text-secondary)" style={{ marginBottom: '12px' }} />
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>Sin proyectos activos</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>Crea uno para ver el progreso aquí.</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {topProyectos.slice(0, 4).map(p => (
                  <Link key={p.id} href={`/dashboard/proyectos/${p.id}/resumen`} style={{ textDecoration: 'none', display: 'block' }}>
                    <div style={{
                      padding: '16px', background: 'var(--bg-elevated)', borderRadius: '16px',
                      border: '1px solid var(--border-subtle)', transition: 'border-color 0.15s',
                    }}
                      onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-default)'}
                      onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-subtle)'}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3, maxWidth: '85%' }}>
                          {p.nombre}
                        </div>
                        <ArrowUpRight size={14} color="var(--text-muted)" style={{ flexShrink: 0, marginTop: '2px' }} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>
                          <span>AVANCE</span>
                          <span style={{ color: 'var(--text-primary)', fontFamily: 'monospace', fontWeight: 900 }}>{p.avance.toFixed(0)}%</span>
                        </div>
                        <div style={{ width: '100%', height: '4px', background: 'var(--border-subtle)', borderRadius: '999px', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%', background: 'var(--accent)',
                            borderRadius: '999px', width: `${Math.min(p.avance, 100)}%`,
                            boxShadow: '0 0 8px var(--accent)',
                          }} />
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
