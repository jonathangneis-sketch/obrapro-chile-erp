'use client';

import React from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useFinanzasDashboard } from '@/hooks/useFinanzasDashboard';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import {
  FolderKanban, DollarSign, TrendingUp, AlertTriangle,
  Building2, ArrowRight, Plus, Zap, Droplets, Flame, Thermometer,
  Cpu, HardHat, Users, CalendarDays, Loader2, ArrowUpRight,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useRiesgosKPIs } from '@/hooks/useRiesgosKPIs';

const fmt = (n: number) =>
  new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n);

const fmtM = (n: number) => {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  return fmt(n);
};

// ── Sub-componentes (Flowrix Style + Dark/Light Support) ──────────────────────

function KPIBento({
  label, value, sub, color, icon: Icon, span = 1,
}: {
  label: string; value: string | number; sub: string;
  color: string; icon: React.ElementType; span?: number;
}) {
  return (
    <div 
      className="relative bg-white/60 dark:bg-white/5 backdrop-blur-2xl border border-gray-200 dark:border-white/10 rounded-[2rem] p-6 flex flex-col justify-between gap-4 overflow-hidden group hover:border-gray-300 dark:hover:border-white/20 transition-colors shadow-lg"
      style={{ gridColumn: `span ${span}` }}
    >
      {/* Glow sutil en el fondo */}
      <div 
        className="absolute -top-10 -right-10 w-32 h-32 rounded-full blur-[50px] opacity-[0.08] dark:opacity-20 pointer-events-none transition-opacity group-hover:opacity-20 dark:group-hover:opacity-40"
        style={{ background: color }} 
      />

      <div className="flex items-center justify-between z-10">
        <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
          {label}
        </span>
        <div 
          className="w-10 h-10 rounded-full flex items-center justify-center"
          style={{ background: `color-mix(in srgb, ${color} 15%, transparent)` }}
        >
          <Icon size={18} color={color} />
        </div>
      </div>
      <div className="z-10 mt-2">
        <div className="text-4xl font-black text-black dark:text-white font-mono tracking-tighter leading-tight transition-colors">
          {value}
        </div>
        <div className="text-[12px] font-medium text-gray-500 dark:text-gray-400 mt-2 flex items-center gap-1 transition-colors">
          {sub}
        </div>
      </div>
    </div>
  );
}

function QuickActionPill({
  label, sub, href, icon: Icon, color,
}: {
  label: string; sub: string; href: string; icon: React.ElementType; color: string;
}) {
  // Accesos rápidos de alto contraste (Blanco en dark mode, Oscuro en light mode)
  return (
    <Link href={href} className="no-underline block">
      <div className="bg-black dark:bg-white rounded-[1.5rem] p-4 flex items-center gap-4 cursor-pointer hover:scale-[1.02] transition-transform shadow-[0_12px_48px_rgba(0,0,0,0.1)]">
        <div 
          className="w-12 h-12 rounded-[14px] flex items-center justify-center flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${color} 15%, transparent)` }}
        >
          <Icon size={22} color={color} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[15px] font-extrabold text-white dark:text-black leading-tight truncate transition-colors">{label}</div>
          <div className="text-[12px] font-medium text-gray-400 dark:text-gray-500 mt-0.5 truncate transition-colors">{sub}</div>
        </div>
        <div className="w-8 h-8 rounded-full border border-gray-800 dark:border-gray-200 flex items-center justify-center text-white dark:text-black transition-colors">
          <ArrowRight size={14} />
        </div>
      </div>
    </Link>
  );
}

// ── Página Principal ─────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user, sesion, loading: authLoading } = useAuth();
  const {
    proyectosActivos,
    proyectosEnEstudio,
    presupuestoTotal,
    avancePromedio,
    topProyectos,
    alertasPlazos,
    loading,
  } = useDashboardData();
  const {
    ingresosRealesMes,
    pendienteCobro,
    facturasVencidasCount,
    loading: loadingFinanzas,
  } = useFinanzasDashboard();
  const { rdiAbiertas, ncrPendientes } = useRiesgosKPIs();

  const fecha = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });

  if (loading || authLoading || loadingFinanzas) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={32} className="text-gray-500 animate-spin" />
      </div>
    );
  }

  if (!sesion?.organizationId) {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    return (
      <div className="flex items-center justify-center min-h-[70vh] p-6">
        <div className="bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200 dark:border-white/10 p-12 max-w-md text-center flex flex-col items-center rounded-[2.5rem] shadow-xl">
          <div className="w-20 h-20 rounded-[2rem] bg-[#FF6B00]/10 border border-[#FF6B00]/20 flex items-center justify-center mb-8">
            <Building2 size={36} color="#FF6B00" />
          </div>
          <h1 className="text-3xl font-black text-black dark:text-white mb-4 tracking-tight transition-colors">
            {isGuest ? 'Explorando en Modo Demo' : 'Configura tu empresa'}
          </h1>
          <p className="text-[15px] text-gray-500 dark:text-gray-400 leading-relaxed mb-8 transition-colors">
            {isGuest
              ? 'Estás usando ObraPro sin una cuenta. Crea tu cuenta para guardar proyectos y acceder al ERP completo.'
              : 'Tu cuenta no tiene empresa asociada. Completa el onboarding para gestionar tus proyectos.'}
          </p>
          <Link 
            href="/dashboard/proyectos/nuevo" 
            className="inline-flex items-center gap-2 px-8 py-4 bg-[#FF6B00] text-white rounded-full font-bold text-sm hover:scale-105 transition-transform shadow-lg"
          >
            Crear primer proyecto <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    );
  }

  const nombreUsuario = user?.displayName?.split(' ')[0] || 'Operador';

  return (
    <div className="px-6 py-12 md:px-12 max-w-[1600px] mx-auto pb-32">

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="mb-14 flex items-end justify-between flex-wrap gap-6"
      >
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 rounded-full bg-[#00FF00] animate-pulse shadow-[0_0_8px_#00FF00]" />
            <div className="text-[11px] font-bold text-gray-500 dark:text-gray-300 uppercase tracking-[0.2em] transition-colors">
              Centro Operacional Conectado
            </div>
          </div>
          <h1 className="text-5xl md:text-[5rem] font-black text-black dark:text-white tracking-tighter leading-[1.05] transition-colors">
            Buenos días, <br className="hidden md:block" />
            <span className="font-[Georgia] italic font-normal text-[#FF6B00]">{nombreUsuario}</span>
          </h1>
          <p className="text-[14px] text-gray-500 dark:text-gray-400 mt-5 font-medium uppercase tracking-widest transition-colors">{fecha}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link 
            href="/dashboard/proyectos/nuevo" 
            className="inline-flex items-center gap-2 px-6 py-3 bg-black dark:bg-white text-white dark:text-black rounded-full font-extrabold text-[13px] hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors shadow-xl"
          >
            <Plus size={16} /> Nuevo Proyecto
          </Link>
        </div>
      </motion.div>

      {alertasPlazos.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mb-10 bg-[#FF6B00]/10 border border-[#FF6B00]/30 rounded-[2rem] p-6 flex items-start gap-4 backdrop-blur-xl"
        >
          <div className="w-12 h-12 rounded-[1.2rem] bg-[#FF6B00] flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(255,107,0,0.4)]">
            <AlertTriangle size={24} color="#fff" />
          </div>
          <div>
            <div className="text-[15px] font-extrabold text-[#FF6B00] mb-2">
              Plazos DOM próximos (Ley 21.718)
            </div>
            <div className="flex flex-wrap gap-2">
              {alertasPlazos.map((a, i) => (
                <Link key={i} href={`/dashboard/proyectos/${a.proyectoId}`} className="text-[13px] text-[#FF6B00] font-bold bg-[#FF6B00]/10 px-4 py-1.5 rounded-full hover:bg-[#FF6B00]/20 transition-colors">
                  {a.nombre} — {a.diasRestantes}d restantes <ArrowUpRight size={14} className="inline mb-0.5" />
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
        className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-12"
      >
        {/* BLOQUE IZQUIERDO */}
        <div className="col-span-1 md:col-span-8 flex flex-col gap-6">
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <KPIBento label="Presupuesto Portafolio" value={fmtM(presupuestoTotal)} sub="Activos" color="#059669" icon={DollarSign} />
            <KPIBento label="Proyectos Activos" value={proyectosActivos} sub={`${proyectosEnEstudio} en estudio`} color="#3B82F6" icon={FolderKanban} />
            <KPIBento label="Avance Promedio" value={`${avancePromedio.toFixed(1)}%`} sub="Curva S Global" color="#8B5CF6" icon={TrendingUp} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="col-span-1 sm:col-span-2 bg-gradient-to-br from-gray-50 dark:from-white/10 to-transparent backdrop-blur-2xl border border-gray-200 dark:border-white/10 rounded-[2.5rem] p-8 flex flex-col justify-between shadow-xl relative overflow-hidden group transition-colors">
              <div className="absolute top-0 right-0 w-64 h-64 bg-[#FF6B00]/10 blur-[80px] rounded-full pointer-events-none transition-opacity group-hover:opacity-100 opacity-50" />
              
              <div className="flex justify-between items-start relative z-10">
                <div>
                  <div className="text-[12px] font-black text-[#FF6B00] uppercase tracking-[0.15em] mb-2">
                    Cuentas por Cobrar
                  </div>
                  <div className="text-5xl font-black text-black dark:text-white font-mono tracking-tighter transition-colors">
                    {fmtM(pendienteCobro)}
                  </div>
                </div>
                <div className="w-14 h-14 rounded-2xl bg-[#FF6B00] flex items-center justify-center shadow-[0_0_30px_rgba(255,107,0,0.4)]">
                  <TrendingUp size={28} color="#fff" />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 mt-10 relative z-10">
                <div className="flex-1 bg-white/80 dark:bg-black/40 p-5 rounded-3xl border border-gray-200 dark:border-white/5 backdrop-blur-md transition-colors">
                  <div className="text-[12px] text-gray-500 dark:text-gray-400 font-medium mb-1">Facturas Emitidas (Mes)</div>
                  <div className="text-xl font-black text-black dark:text-white font-mono transition-colors">{fmtM(ingresosRealesMes)}</div>
                </div>
                <div className={cn(
                  "flex-1 p-5 rounded-3xl border backdrop-blur-md transition-colors",
                  facturasVencidasCount > 0 
                    ? "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20" 
                    : "bg-white/80 dark:bg-black/40 border-gray-200 dark:border-white/5"
                )}>
                  <div className={cn("text-[12px] font-medium mb-1 transition-colors", facturasVencidasCount > 0 ? "text-red-500 dark:text-red-400" : "text-gray-500 dark:text-gray-400")}>
                    {facturasVencidasCount > 0 ? '¡Facturas Vencidas!' : 'Vencimientos'}
                  </div>
                  <div className={cn("text-xl font-black font-mono flex items-center gap-2 transition-colors", facturasVencidasCount > 0 ? "text-red-600 dark:text-red-400" : "text-black dark:text-white")}>
                    {facturasVencidasCount} <ArrowRight size={16} />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white/60 dark:bg-white/5 backdrop-blur-2xl border border-gray-200 dark:border-white/10 rounded-[2.5rem] p-6 flex flex-col gap-4 justify-center shadow-lg transition-colors">
              <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest px-2 transition-colors">
                Control de Riesgos
              </div>
              
              <Link href="/dashboard/control-obra/rdi" className="no-underline block">
                <div className="flex items-center justify-between p-4 bg-white dark:bg-black/40 rounded-3xl border border-gray-100 dark:border-white/5 hover:border-gray-300 dark:hover:border-white/20 transition-colors shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={cn("w-2.5 h-2.5 rounded-full shadow-sm", rdiAbiertas > 0 ? "bg-red-500 shadow-red-500/50" : "bg-emerald-500 shadow-emerald-500/50")} />
                    <span className="text-[14px] font-bold text-black dark:text-white transition-colors">RDI Abiertas</span>
                  </div>
                  <span className={cn("text-[16px] font-black font-mono", rdiAbiertas > 0 ? "text-red-500 dark:text-red-400" : "text-black dark:text-white")}>
                    {rdiAbiertas}
                  </span>
                </div>
              </Link>

              <Link href="/dashboard/control-obra/ncr" className="no-underline block">
                <div className="flex items-center justify-between p-4 bg-white dark:bg-black/40 rounded-3xl border border-gray-100 dark:border-white/5 hover:border-gray-300 dark:hover:border-white/20 transition-colors shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={cn("w-2.5 h-2.5 rounded-full shadow-sm", ncrPendientes > 0 ? "bg-amber-500 shadow-amber-500/50" : "bg-emerald-500 shadow-emerald-500/50")} />
                    <span className="text-[14px] font-bold text-black dark:text-white transition-colors">NCR Pendientes</span>
                  </div>
                  <span className={cn("text-[16px] font-black font-mono", ncrPendientes > 0 ? "text-amber-500" : "text-black dark:text-white")}>
                    {ncrPendientes}
                  </span>
                </div>
              </Link>
            </div>
          </div>

          <div className="bg-white/60 dark:bg-white/5 backdrop-blur-2xl border border-gray-200 dark:border-white/10 rounded-[2.5rem] p-8 shadow-lg transition-colors">
             <div className="text-[12px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-6 transition-colors">
              Motores Normativos
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Eléctrico', sub: 'RIC N°4', href: '/dashboard/herramientas/electrico', icon: Zap, color: '#F59E0B' },
                { label: 'Sanitario', sub: 'NCh 2485', href: '/dashboard/herramientas/sanitario', icon: Droplets, color: '#3B82F6' },
                { label: 'Gas', sub: 'DS 66 SEC', href: '/dashboard/herramientas/gas', icon: Flame, color: '#FF6B00' },
                { label: 'Térmico', sub: 'OGUC 4.1.10', href: '/dashboard/herramientas/termico', icon: Thermometer, color: '#8B5CF6' },
              ].map(t => (
                <Link key={t.href} href={t.href} className="no-underline block group">
                  <div className="bg-white dark:bg-black/30 rounded-[1.5rem] p-5 flex flex-col items-center text-center gap-3 border border-gray-100 dark:border-white/5 transition-all duration-300 group-hover:-translate-y-1 group-hover:bg-gray-50 dark:group-hover:bg-white/10 shadow-sm"
                       style={{ borderColor: `color-mix(in srgb, ${t.color} 0%, transparent)` }}>
                    <div 
                      className="w-14 h-14 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110"
                      style={{ background: `color-mix(in srgb, ${t.color} 15%, transparent)` }}
                    >
                      <t.icon size={24} color={t.color} />
                    </div>
                    <div>
                      <div className="text-[14px] font-extrabold text-black dark:text-white group-hover:text-[var(--hover-color)] transition-colors" style={{ '--hover-color': t.color } as React.CSSProperties}>{t.label}</div>
                      <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400 mt-1 transition-colors">{t.sub}</div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* BLOQUE DERECHO */}
        <div className="col-span-1 md:col-span-4 flex flex-col gap-6">
          
          <div className="flex flex-col gap-3">
            <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-2 px-2 transition-colors">
              Flujos de Trabajo
            </div>
            <QuickActionPill label="Control de Asistencia" sub="Registrar trabajadores" href="/dashboard/rrhh/trabajadores" icon={Users} color="#FF6B00" />
            <QuickActionPill label="Programación de Obra" sub="Gantt y ruta crítica" href="/dashboard/programacion" icon={CalendarDays} color="#FF6B00" />
            <QuickActionPill label="Análisis de Precios" sub="APU y Costos" href="/dashboard/apus" icon={HardHat} color="#FF6B00" />
            <QuickActionPill label="IA ObraPro Copiloto" sub="Análisis normativo" href="/dashboard/ia" icon={Cpu} color="#7C3AED" />
          </div>

          <div className="bg-white/60 dark:bg-white/5 backdrop-blur-2xl border border-gray-200 dark:border-white/10 rounded-[2.5rem] p-6 flex-1 flex flex-col mt-4 shadow-lg transition-colors">
            <div className="flex items-center justify-between mb-6 px-2">
              <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest transition-colors">
                Obras Activas
              </div>
              <Link 
                href="/dashboard/proyectos" 
                className="text-[11px] font-extrabold text-[#FF6B00] bg-[#FF6B00]/10 px-4 py-1.5 rounded-full hover:bg-[#FF6B00]/20 transition-colors"
              >
                Ver todas
              </Link>
            </div>

            {topProyectos.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center opacity-50 p-6">
                <Building2 size={36} className="mb-4 text-black dark:text-white" />
                <div className="text-[14px] font-bold text-black dark:text-white transition-colors">Sin proyectos activos</div>
                <div className="text-[12px] text-gray-500 dark:text-gray-400 mt-2 transition-colors">Crea uno para ver el progreso aquí.</div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {topProyectos.slice(0, 4).map((p, i) => (
                  <Link key={p.id} href={`/dashboard/proyectos/${p.id}/resumen`} className="no-underline block group">
                    <div className="p-5 bg-white dark:bg-black/40 rounded-3xl border border-gray-100 dark:border-white/5 group-hover:border-gray-300 dark:group-hover:border-white/20 transition-all shadow-sm">
                      <div className="flex justify-between items-start mb-4">
                        <div className="text-[14px] font-bold text-black dark:text-white truncate max-w-[80%] transition-colors">
                          {p.nombre}
                        </div>
                        <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center text-black dark:text-white group-hover:bg-[#FF6B00] group-hover:text-white dark:group-hover:text-black transition-colors">
                          <ArrowUpRight size={14} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] text-gray-500 dark:text-gray-400 mb-2 transition-colors">
                          <span className="font-bold uppercase tracking-widest">Avance</span>
                          <span className="font-black text-black dark:text-white font-mono transition-colors">{p.avance.toFixed(0)}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-[#FF6B00] rounded-full shadow-[0_0_10px_#FF6B00] transition-all duration-1000" 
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
