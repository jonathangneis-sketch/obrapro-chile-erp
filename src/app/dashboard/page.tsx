"use client";

import React, { useState, useEffect } from "react";
import {
  Briefcase, GraduationCap, Cpu, ShieldCheck,
  Zap, Droplets, Flame, Thermometer,
  ChevronRight, FolderOpen, Plus, ArrowUpRight,
  Clock, Gavel, BookOpen, Calculator, BarChart3,
  Ruler, Building2, Mountain, MessageSquare, Sparkles,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Project {
  id: string;
  nombre: string;
  tipo?: string;
  region?: string;
  fase?: string;
  especialidades?: string[];
  actualizadoEn?: { seconds: number } | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function timeAgo(seconds: number): string {
  const diff = Math.floor(Date.now() / 1000) - seconds;
  if (diff < 60) return "Ahora";
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

function getFaseColor(fase?: string) {
  if (fase === "ejecucion")  return { cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20", label: "Ejecución" };
  if (fase === "licitacion") return { cls: "bg-amber-500/15 text-amber-400 border-amber-500/20",   label: "Licitación" };
  return                            { cls: "bg-blue-500/15 text-blue-400 border-blue-500/20",        label: "Estudio" };
}

// ─── Datos de herramientas ────────────────────────────────────────────────────

const INSTALACIONES = [
  { name: "Eléctrico",      href: "/dashboard/herramientas/electrico",      icon: Zap,         color: "text-yellow-400",  ring: "ring-yellow-500/20",  bg: "bg-yellow-500/10",   badge: "RIC N°4" },
  { name: "Gas",            href: "/dashboard/herramientas/gas",            icon: Flame,       color: "text-orange-400",  ring: "ring-orange-500/20",  bg: "bg-orange-500/10",   badge: "DS N°66" },
  { name: "Agua Potable",   href: "/dashboard/herramientas/sanitario",      icon: Droplets,    color: "text-cyan-400",    ring: "ring-cyan-500/20",    bg: "bg-cyan-500/10",     badge: "NCh 2485" },
  { name: "Alcantarillado", href: "/dashboard/herramientas/alcantarillado", icon: Droplets,    color: "text-emerald-400", ring: "ring-emerald-500/20", bg: "bg-emerald-500/10",  badge: "RIDDA" },
  { name: "Térmico",        href: "/dashboard/herramientas/termico",        icon: Thermometer, color: "text-red-400",     ring: "ring-red-500/20",     bg: "bg-red-500/10",      badge: "NCh 853" },
];

const ECONOMIA = [
  { name: "Cubicaciones",   href: "/dashboard/herramientas/cubicaciones",   icon: Ruler,       color: "text-purple-400",  ring: "ring-purple-500/20",  bg: "bg-purple-500/10",   badge: "NCh 353" },
  { name: "APU",            href: "/dashboard/herramientas/apu",            icon: Calculator,  color: "text-emerald-400", ring: "ring-emerald-500/20", bg: "bg-emerald-500/10",  badge: "NCh 1156" },
  { name: "Presupuesto",    href: "/dashboard/herramientas/presupuesto",    icon: BarChart3,   color: "text-amber-400",   ring: "ring-amber-500/20",   bg: "bg-amber-500/10",    badge: "IVA 19%" },
];

const ANALISIS = [
  { name: "Estructural",       href: "/dashboard/herramientas/estructural",    icon: Building2, color: "text-orange-400", ring: "ring-orange-500/20", bg: "bg-orange-500/10",  badge: "NCh 430" },
  { name: "Mec. de Suelos",   href: "/dashboard/herramientas/mecanica-suelos", icon: Mountain,  color: "text-stone-400",  ring: "ring-stone-500/20",  bg: "bg-stone-500/10",   badge: "NCh 1508" },
];

const NORMATIVAS_LINKS = [
  { name: "RIC N°4 — Instalaciones Eléctricas", href: "/dashboard/normativas" },
  { name: "OGUC — Ordenanza General",           href: "/dashboard/normativas" },
  { name: "RIDDA — Agua Potable",               href: "/dashboard/normativas" },
  { name: "DS N°66 — Gas Domiciliario",         href: "/dashboard/normativas" },
  { name: "NCh 853 — Normativa Térmica",        href: "/dashboard/normativas" },
  { name: "NCh 430 — Hormigón Armado",          href: "/dashboard/normativas" },
];

// ─── Componente tarjeta de herramienta ───────────────────────────────────────

function ToolChip({ t }: { t: typeof INSTALACIONES[0] }) {
  return (
    <Link href={t.href}>
      <div className={cn(
        "group flex items-center gap-3 px-3 py-2.5 rounded-xl border border-white/10 bg-white/5",
        "hover:bg-white/10 hover:border-white/20 transition-all duration-200 cursor-pointer"
      )}>
        <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ring-1", t.bg, t.ring)}>
          <t.icon size={14} className={t.color} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-200 truncate">{t.name}</p>
          <p className="text-[8px] text-slate-600 uppercase tracking-widest">{t.badge}</p>
        </div>
        <ArrowUpRight size={11} className="text-slate-700 group-hover:text-slate-400 transition-colors shrink-0" />
      </div>
    </Link>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ totalProyectos: 0, especialidades: 0 });

  const firstName = user?.displayName?.split(" ")[0] || "Ingeniero";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const q = query(
          collection(db, "proyectos"),
          where("userId", "==", user.uid),
          orderBy("actualizadoEn", "desc"),
          limit(4)
        );
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Project));
        const totalEsp = docs.reduce((acc, p) => acc + (p.especialidades?.length ?? 0), 0);
        setProjects(docs);
        setStats({ totalProyectos: snap.size, especialidades: totalEsp });
      } catch {
        toast("No se pudieron cargar los proyectos", "error");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, toast]);

  return (
    <div className="space-y-6 pb-16">

      {/* ── HEADER ── */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[9px] font-black text-slate-600 uppercase tracking-[0.4em] mb-1">
            {new Date().toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="text-2xl font-black text-slate-100 tracking-tight">
            {greeting},{" "}
            <span className="text-engineering-red">{firstName}</span>
          </h1>
        </div>
        <Link href="/dashboard/proyectos/nuevo">
          <button className="flex items-center gap-2 px-5 py-3 bg-engineering-red hover:bg-red-600 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest transition-all shadow-lg shadow-red-900/30 active:scale-95">
            <Plus size={14} />
            Nuevo Proyecto
          </button>
        </Link>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: "Proyectos",
            value: loading ? "—" : String(stats.totalProyectos),
            sub: "en tu cuenta",
            icon: Briefcase,
            color: "text-blue-400",
            bg: "bg-blue-500/10",
            href: "/dashboard/proyectos",
          },
          {
            label: "Especialidades",
            value: loading ? "—" : String(stats.especialidades),
            sub: "calculadas",
            icon: Cpu,
            color: "text-engineering-red",
            bg: "bg-red-500/10",
            href: "/dashboard/proyectos",
          },
          {
            label: "Planillas",
            value: "10",
            sub: "calculadores activos",
            icon: ShieldCheck,
            color: "text-emerald-400",
            bg: "bg-emerald-500/10",
            href: "/dashboard/herramientas",
          },
          {
            label: "Academia",
            value: "IA",
            sub: "tutor disponible",
            icon: GraduationCap,
            color: "text-indigo-400",
            bg: "bg-indigo-500/10",
            href: "/dashboard/estudio",
          },
        ].map((kpi) => (
          <Link key={kpi.label} href={kpi.href}>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center gap-4 hover:bg-white/8 hover:border-white/20 transition-all cursor-pointer group">
              <div className={cn("p-3 rounded-xl shrink-0", kpi.bg)}>
                <kpi.icon size={18} className={kpi.color} />
              </div>
              <div>
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{kpi.label}</p>
                <p className="text-2xl font-black text-slate-100 leading-none mt-0.5">{kpi.value}</p>
                <p className="text-[9px] text-slate-600 uppercase tracking-widest mt-1">{kpi.sub}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* ── CUERPO PRINCIPAL ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* ── COLUMNA IZQUIERDA (8 cols) ── */}
        <div className="lg:col-span-8 space-y-5">

          {/* Proyectos recientes */}
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <h2 className="text-[11px] font-black text-slate-200 uppercase tracking-widest">Proyectos Recientes</h2>
                <p className="text-[9px] text-slate-600 uppercase tracking-widest mt-0.5">Últimas actualizaciones</p>
              </div>
              <Link href="/dashboard/proyectos">
                <button className="flex items-center gap-1 text-[9px] font-black text-slate-500 hover:text-engineering-red uppercase tracking-widest transition-colors">
                  Ver todos <ArrowUpRight size={11} />
                </button>
              </Link>
            </div>

            <div>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="px-5 py-4 flex items-center gap-4 border-b border-white/5 animate-pulse">
                    <div className="w-9 h-9 bg-white/10 rounded-xl shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-2.5 bg-white/10 rounded w-2/5" />
                      <div className="h-2 bg-white/5 rounded w-1/4" />
                    </div>
                  </div>
                ))
              ) : projects.length === 0 ? (
                <div className="px-5 py-12 flex flex-col items-center gap-4 text-center">
                  <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center">
                    <FolderOpen size={22} className="text-slate-600" />
                  </div>
                  <div>
                    <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Sin proyectos aún</p>
                    <p className="text-[9px] text-slate-700 uppercase tracking-widest mt-1">Crea tu primer proyecto para comenzar</p>
                  </div>
                  <Link href="/dashboard/proyectos/nuevo">
                    <button className="px-5 py-2.5 bg-engineering-red hover:bg-red-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest transition-colors shadow-lg shadow-red-900/20">
                      Crear Proyecto
                    </button>
                  </Link>
                </div>
              ) : (
                projects.map((p) => {
                  const fase = getFaseColor(p.fase);
                  const updatedAt = p.actualizadoEn?.seconds ? timeAgo(p.actualizadoEn.seconds) : "—";
                  return (
                    <Link key={p.id} href={`/dashboard/proyectos/${p.id}`}>
                      <div className="px-5 py-4 flex items-center gap-4 border-b border-white/5 hover:bg-white/5 transition-colors group cursor-pointer">
                        <div className="w-9 h-9 bg-blue-500/10 rounded-xl flex items-center justify-center shrink-0">
                          <Briefcase size={15} className="text-blue-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-black text-slate-200 uppercase tracking-tight truncate">{p.nombre}</p>
                          <p className="text-[9px] text-slate-600 uppercase tracking-widest mt-0.5 truncate">
                            {p.tipo || "Sin tipo"}{p.region ? ` · ${p.region}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className={cn("text-[8px] font-black px-2 py-0.5 rounded-full border uppercase tracking-widest hidden sm:inline", fase.cls)}>
                            {fase.label}
                          </span>
                          <div className="flex items-center gap-1 text-[9px] text-slate-700">
                            <Clock size={9} />
                            <span>{updatedAt}</span>
                          </div>
                          <ChevronRight size={13} className="text-slate-700 group-hover:text-engineering-red transition-colors" />
                        </div>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* Herramientas — 3 grupos */}
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <h2 className="text-[11px] font-black text-slate-200 uppercase tracking-widest">Planillas de Cálculo</h2>
                <p className="text-[9px] text-slate-600 uppercase tracking-widest mt-0.5">10 calculadores · Normativa chilena vigente</p>
              </div>
              <Link href="/dashboard/herramientas">
                <button className="flex items-center gap-1 text-[9px] font-black text-slate-500 hover:text-engineering-red uppercase tracking-widest transition-colors">
                  Ver todas <ArrowUpRight size={11} />
                </button>
              </Link>
            </div>
            <div className="p-4 space-y-4">

              {/* Instalaciones */}
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-600 mb-2 px-1">Instalaciones</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                  {INSTALACIONES.map(t => <ToolChip key={t.href} t={t} />)}
                </div>
              </div>

              {/* Economía */}
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-600 mb-2 px-1">Economía de Obra</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                  {ECONOMIA.map(t => <ToolChip key={t.href} t={t} />)}
                </div>
              </div>

              {/* Análisis */}
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-600 mb-2 px-1">Análisis Técnico — Referencia</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                  {ANALISIS.map(t => <ToolChip key={t.href} t={t} />)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── COLUMNA DERECHA (4 cols) ── */}
        <div className="lg:col-span-4 space-y-4">

          {/* NotebookLM — Consultor IA */}
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-indigo-950/60 via-slate-900/80 to-purple-950/40 p-5">
            {/* Glow decorativo */}
            <div className="absolute -top-8 -right-8 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-500">NotebookLM · Gemini 2.5</span>
              </div>
              <div className="flex items-start gap-3 mb-4">
                <div className="w-9 h-9 bg-indigo-500/20 rounded-xl flex items-center justify-center shrink-0 ring-1 ring-indigo-500/30">
                  <Sparkles size={16} className="text-indigo-400" />
                </div>
                <div>
                  <p className="text-sm font-black text-slate-100 leading-tight">Consultor IA</p>
                  <p className="text-[9px] text-slate-500 mt-0.5 leading-relaxed">
                    Pregunta sobre cálculos, normativas y dudas técnicas grounded en tus cuadernos de estudio.
                  </p>
                </div>
              </div>

              {/* Cuadernos disponibles */}
              <div className="space-y-2 mb-4">
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-600">Cuadernos activos</p>
                {[
                  { name: "Excel para Constructores", desc: "Planillas · Cubicación · Enfierradura", color: "text-emerald-400", bg: "bg-emerald-500/10", ring: "ring-emerald-500/20", url: "https://notebooklm.google.com/notebook/0f591ead-7305-4644-9b7e-2cfdd2ecc55f" },
                  { name: "Estudios MVP",              desc: "Normativa · Motores · Cálculo",        color: "text-indigo-400",  bg: "bg-indigo-500/10",  ring: "ring-indigo-500/20",  url: "https://notebooklm.google.com/notebook/78de744d-9484-4e35-a847-59e43d7678f9" },
                ].map(nb => (
                  <a key={nb.name} href={nb.url} target="_blank" rel="noopener noreferrer">
                    <div className={cn("flex items-center gap-3 px-3 py-2.5 rounded-xl border border-white/10 hover:border-white/20 transition-all cursor-pointer", nb.bg, "ring-1", nb.ring)}>
                      <BookOpen size={12} className={nb.color} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[9px] font-black text-slate-200 truncate">{nb.name}</p>
                        <p className="text-[7px] text-slate-600 uppercase tracking-widest truncate">{nb.desc}</p>
                      </div>
                      <ArrowUpRight size={10} className="text-slate-700 shrink-0" />
                    </div>
                  </a>
                ))}
              </div>

              {/* Preguntas sugeridas */}
              <div className="space-y-1.5 mb-4">
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-600">Preguntas frecuentes</p>
                {[
                  { q: "¿Cómo calcular la sección de conductor para un circuito de 3500W?", nb: "excel-para-constructores" },
                  { q: "¿Qué dice la RIDDA sobre el estanque de reserva?",                  nb: "estudios-mvp" },
                  { q: "¿Cómo se aplica el factor de simultaneidad en gas DS66?",            nb: "estudios-mvp" },
                ].map(({ q, nb }) => {
                  const url = nb === "estudios-mvp"
                    ? "https://notebooklm.google.com/notebook/78de744d-9484-4e35-a847-59e43d7678f9"
                    : "https://notebooklm.google.com/notebook/0f591ead-7305-4644-9b7e-2cfdd2ecc55f";
                  return (
                    <a key={q} href={url} target="_blank" rel="noopener noreferrer">
                      <div className="w-full text-left px-3 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all group cursor-pointer">
                        <p className="text-[8px] text-slate-400 group-hover:text-slate-200 transition-colors leading-relaxed">{q}</p>
                      </div>
                    </a>
                  );
                })}
              </div>

              <a href="https://notebooklm.google.com/notebook/78de744d-9484-4e35-a847-59e43d7678f9" target="_blank" rel="noopener noreferrer">
                <button className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-indigo-900/30">
                  <MessageSquare size={13} />
                  Abrir NotebookLM
                </button>
              </a>
            </div>
          </div>

          {/* Licitaciones CTA */}
          <Link href="/dashboard/licitacion">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-engineering-navy/80 to-slate-900 p-5 group cursor-pointer hover:border-white/20 transition-all">
              <div className="absolute -bottom-4 -right-4 opacity-5">
                <Gavel size={80} />
              </div>
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-500">Mercado Público</span>
                </div>
                <p className="text-sm font-black text-slate-100 uppercase tracking-tight">Licitaciones</p>
                <p className="text-[9px] text-slate-500 mt-1">Compatibles con tu perfil técnico</p>
                <div className="flex items-center gap-1.5 mt-4 text-[9px] font-black uppercase tracking-widest text-slate-600 group-hover:text-slate-300 transition-colors">
                  <span>Ver Licitaciones</span>
                  <ArrowUpRight size={11} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </div>
            </div>
          </Link>

          {/* Normativas quick links */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck size={12} className="text-slate-600" />
              <p className="text-[9px] font-black text-slate-600 uppercase tracking-[0.3em]">Normativas de Referencia</p>
            </div>
            <div className="space-y-0.5">
              {NORMATIVAS_LINKS.map((link) => (
                <Link key={link.name} href={link.href}>
                  <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-white/5 transition-colors group cursor-pointer">
                    <div className="w-1.5 h-1.5 rounded-full bg-engineering-red/50 shrink-0" />
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wide truncate group-hover:text-slate-200 transition-colors">{link.name}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Academia CTA */}
          <Link href="/dashboard/estudio">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center gap-4 hover:bg-white/8 hover:border-white/20 transition-all group cursor-pointer">
              <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center shrink-0 ring-1 ring-indigo-500/20">
                <GraduationCap size={18} className="text-indigo-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-black text-slate-200 uppercase tracking-tight">Academia</p>
                <p className="text-[8px] text-slate-600 uppercase tracking-widest mt-0.5">Malla curricular · Tutor IA · GPA</p>
              </div>
              <ChevronRight size={14} className="text-slate-700 group-hover:text-indigo-400 transition-colors shrink-0" />
            </div>
          </Link>

        </div>
      </div>

      {/* ── FOOTER NORMATIVO ── */}
      <div className="flex items-start gap-4 px-5 py-4 bg-white/3 border border-white/8 rounded-2xl">
        <ShieldCheck size={16} className="text-slate-600 shrink-0 mt-0.5" />
        <p className="text-[8px] text-slate-700 font-bold uppercase tracking-widest leading-relaxed">
          SEC RIC N°01–19 · RIDDA DS MOP N°50 · DS N°66/2007 · NCh 853:2021 · NCh 430 · NCh 1508 · NCh 1156 · OGUC Art. 4.1.10 · DS N°61
        </p>
      </div>

    </div>
  );
}
