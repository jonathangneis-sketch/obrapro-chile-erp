"use client";

import React, { useState, useEffect } from "react";
import {
  Briefcase, GraduationCap, Cpu, ShieldCheck,
  Zap, Droplets, Flame, Thermometer,
  ChevronRight, FolderOpen, Plus, ArrowUpRight,
  FileText, Clock, Gavel, BookOpen,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface Project {
  id: string;
  nombre: string;
  tipo?: string;
  region?: string;
  fase?: string;
  especialidades?: string[];
  actualizadoEn?: { seconds: number } | null;
}
interface DashStats { totalProyectos: number; especialidades: number; loading: boolean; }

function timeAgo(seconds: number): string {
  const diff = Math.floor(Date.now() / 1000) - seconds;
  if (diff < 60) return "Hace un momento";
  if (diff < 3600) return `Hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `Hace ${Math.floor(diff / 3600)}h`;
  return `Hace ${Math.floor(diff / 86400)}d`;
}

function getFaseColor(fase?: string) {
  if (fase === "ejecucion")  return { badge: "bg-green-50 text-green-700 border-green-100 dark:bg-green-950/30 dark:text-green-400 dark:border-green-900/30", label: "Ejecucion" };
  if (fase === "licitacion") return { badge: "bg-yellow-50 text-yellow-700 border-yellow-100 dark:bg-yellow-950/30 dark:text-yellow-400 dark:border-yellow-900/30", label: "Licitacion" };
  return { badge: "bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-900/30", label: "Estudio" };
}

const TOOLS = [
  { name: "Cuadro de Cargas", href: "/dashboard/herramientas/electrico", icon: Zap,         color: "text-yellow-500 bg-yellow-50 border-yellow-100 dark:bg-yellow-950/30 dark:border-yellow-900/30",  desc: "RIC N°4" },
  { name: "Agua Potable AP",  href: "/dashboard/herramientas/sanitario", icon: Droplets,    color: "text-cyan-500 bg-cyan-50 border-cyan-100 dark:bg-cyan-950/30 dark:border-cyan-900/30",              desc: "NCh 2485" },
  { name: "Gas DS 66",        href: "/dashboard/herramientas/gas",       icon: Flame,       color: "text-orange-500 bg-orange-50 border-orange-100 dark:bg-orange-950/30 dark:border-orange-900/30",    desc: "SEC Chile" },
  { name: "Termico OGUC",    href: "/dashboard/herramientas/termico",   icon: Thermometer, color: "text-red-400 bg-red-50 border-red-100 dark:bg-red-950/30 dark:border-red-900/30",                    desc: "NCh 853" },
  { name: "Normativas",       href: "/dashboard/normativas",             icon: ShieldCheck, color: "text-indigo-500 bg-indigo-50 border-indigo-100 dark:bg-indigo-950/30 dark:border-indigo-900/30",    desc: "RIC / OGUC / RIDDA" },
  { name: "Licitaciones",     href: "/dashboard/licitacion",            icon: Gavel,       color: "text-engineering-red bg-red-50 border-red-100 dark:bg-red-950/30 dark:border-red-900/30",            desc: "Mercado Publico" },
];

const NORMATIVAS = [
  { name: "RIC N°4 — Conductores", pct: 100, color: "bg-green-500" },
  { name: "RIDDA Anexo 3",                   pct: 92,  color: "bg-engineering-navy dark:bg-blue-500" },
  { name: "OGUC Cap. 4",                     pct: 85,  color: "bg-engineering-red" },
  { name: "DS N°66 — Gas",         pct: 78,  color: "bg-orange-400" },
];

const QUICK_LINKS = [
  { name: "RIC N°4 — Instalaciones Electricas", href: "/dashboard/normativas" },
  { name: "OGUC — Ordenanza General",                href: "/dashboard/normativas" },
  { name: "RIDDA — Agua Potable",                    href: "/dashboard/normativas" },
  { name: "DS N°66 — Gas Domiciliario",         href: "/dashboard/normativas" },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [stats, setStats] = useState<DashStats>({ totalProyectos: 0, especialidades: 0, loading: true });

  const firstName = user?.displayName?.split(" ")[0] || "Ingeniero";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Buenos dias" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const currentDate = new Date().toLocaleDateString("es-CL", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const q = query(
          collection(db, "proyectos"),
          where("userId", "==", user.uid),
          orderBy("actualizadoEn", "desc"),
          limit(5)
        );
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Project));
        const totalEsp = docs.reduce((acc, p) => acc + (p.especialidades?.length ?? 0), 0);
        setProjects(docs);
        setStats({ totalProyectos: snap.size, especialidades: totalEsp, loading: false });
      } catch (err) {
        console.error("Error cargando proyectos:", err);
        setStats(s => ({ ...s, loading: false }));
        toast("No se pudieron cargar los proyectos. Verifica tu conexion.", "error");
      }
    })();
  }, [user, toast]);

  return (
    <div className="space-y-8 pb-16">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] mb-1 capitalize">{currentDate}</p>
          <h1 className="text-2xl font-black text-engineering-navy dark:text-slate-100 tracking-tight">
            {greeting},{" "}<span className="text-engineering-red">{firstName}</span>
          </h1>
        </div>
        <Link href="/dashboard/proyectos/nuevo">
          <button className="flex items-center gap-2 px-5 py-3 bg-engineering-navy dark:bg-slate-700 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest hover:bg-engineering-red transition-all shadow-md active:scale-95">
            <Plus size={15} />
            Nuevo Proyecto
          </button>
        </Link>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {([
          { label: "Proyectos",      value: stats.loading ? "—" : String(stats.totalProyectos), icon: Briefcase,     sub: "en tu cuenta",    accent: "text-engineering-navy dark:text-blue-400", bg: "bg-engineering-navy/5 dark:bg-blue-500/10" },
          { label: "Especialidades", value: stats.loading ? "—" : String(stats.especialidades), icon: Cpu,           sub: "calculadas",      accent: "text-engineering-red",                    bg: "bg-red-50 dark:bg-red-950/20" },
          { label: "Academia",       value: "8°",                                               icon: GraduationCap, sub: "semestre activo", accent: "text-indigo-500",                         bg: "bg-indigo-50 dark:bg-indigo-950/20" },
          { label: "Normativas",     value: "4",                                                      icon: ShieldCheck,   sub: "motores activos", accent: "text-green-600",                          bg: "bg-green-50 dark:bg-green-950/20" },
        ] as const).map((kpi) => (
          <div key={kpi.label} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
            <div className={cn("p-3 rounded-xl flex-shrink-0", kpi.bg, kpi.accent)}>
              <kpi.icon size={20} />
            </div>
            <div>
              <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{kpi.label}</p>
              <p className="text-2xl font-black text-engineering-navy dark:text-slate-100 leading-none mt-0.5">{kpi.value}</p>
              <p className="text-[9px] text-slate-300 dark:text-slate-600 uppercase tracking-widest mt-1">{kpi.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Herramientas */}
      <div>
        <h2 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.4em] mb-3">Herramientas de Calculo</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {TOOLS.map((tool) => (
            <Link key={tool.name} href={tool.href}>
              <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex flex-col gap-3 hover:shadow-md hover:border-slate-200 dark:hover:border-slate-700 transition-all group cursor-pointer h-full">
                <div className={cn("w-10 h-10 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-110", tool.color)}>
                  <tool.icon size={18} />
                </div>
                <div>
                  <p className="text-[11px] font-black text-engineering-navy dark:text-slate-200 leading-tight">{tool.name}</p>
                  <p className="text-[9px] text-slate-400 dark:text-slate-600 uppercase tracking-widest mt-0.5">{tool.desc}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Main + Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left col */}
        <div className="lg:col-span-8 space-y-5">

          {/* Proyectos recientes */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-50 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-black text-engineering-navy dark:text-slate-100 uppercase tracking-tight">Proyectos Recientes</h2>
                <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">Ultimas actualizaciones</p>
              </div>
              <Link href="/dashboard/proyectos">
                <button className="flex items-center gap-1 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest hover:text-engineering-red transition-colors">
                  Ver todos <ArrowUpRight size={12} />
                </button>
              </Link>
            </div>

            <div className="divide-y divide-slate-50 dark:divide-slate-800/60">
              {stats.loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="px-6 py-4 flex items-center gap-4 animate-pulse">
                    <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-xl flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded w-1/2" />
                      <div className="h-2 bg-slate-50 dark:bg-slate-800/50 rounded w-1/3" />
                    </div>
                  </div>
                ))
              ) : projects.length === 0 ? (
                <div className="px-6 py-12 flex flex-col items-center gap-4 text-center">
                  <div className="w-14 h-14 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center">
                    <FolderOpen size={24} className="text-slate-300 dark:text-slate-600" />
                  </div>
                  <div>
                    <p className="text-sm font-black text-slate-400 dark:text-slate-500 uppercase">Sin proyectos aun</p>
                    <p className="text-[10px] text-slate-300 dark:text-slate-600 uppercase tracking-widest mt-1">Crea tu primer proyecto para comenzar</p>
                  </div>
                  <Link href="/dashboard/proyectos/nuevo">
                    <button className="mt-1 px-5 py-2.5 bg-engineering-navy dark:bg-slate-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-engineering-red transition-colors">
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
                      <div className="px-6 py-4 flex items-center gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer">
                        <div className="w-10 h-10 bg-engineering-navy/5 dark:bg-blue-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
                          <Briefcase size={17} className="text-engineering-navy dark:text-blue-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black text-engineering-navy dark:text-slate-200 uppercase tracking-tight truncate">{p.nombre}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[9px] text-slate-400 dark:text-slate-500 uppercase tracking-widest">{p.tipo || "Sin tipo"}</span>
                            {p.region && (
                              <>
                                <span className="text-slate-200 dark:text-slate-700">·</span>
                                <span className="text-[9px] text-slate-400 dark:text-slate-500 uppercase tracking-widest">{p.region}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className={cn("text-[9px] font-black px-2 py-0.5 rounded-full border uppercase tracking-widest hidden sm:inline", fase.badge)}>
                            {fase.label}
                          </span>
                          <div className="flex items-center gap-1 text-[9px] text-slate-300 dark:text-slate-600">
                            <Clock size={10} />
                            <span>{updatedAt}</span>
                          </div>
                          <ChevronRight size={14} className="text-slate-200 dark:text-slate-700 group-hover:text-engineering-red transition-colors" />
                        </div>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* Academia CTA */}
          <Link href="/dashboard/estudio">
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 flex items-center gap-5 hover:shadow-md hover:border-indigo-100 dark:hover:border-indigo-900/30 transition-all group cursor-pointer">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl flex items-center justify-center flex-shrink-0">
                <GraduationCap size={22} className="text-indigo-500" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-black text-engineering-navy dark:text-slate-200 uppercase tracking-tight">Academia</p>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-0.5">Malla curricular · Tutor IA · GPA</p>
              </div>
              <ChevronRight size={16} className="text-slate-200 dark:text-slate-700 group-hover:text-indigo-500 transition-colors" />
            </div>
          </Link>
        </div>

        {/* Right panel */}
        <div className="lg:col-span-4 space-y-4">

          {/* Normative compliance */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck size={14} className="text-engineering-navy dark:text-blue-400" />
              <h3 className="text-[10px] font-black text-engineering-navy dark:text-slate-300 uppercase tracking-widest">Cobertura Normativa</h3>
            </div>
            <div className="space-y-3.5">
              {NORMATIVAS.map((n) => (
                <div key={n.name} className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{n.name}</span>
                    <span className="text-[10px] font-black text-engineering-navy dark:text-slate-300">{n.pct}%</span>
                  </div>
                  <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full", n.color)} style={{ width: `${n.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Licitacion CTA */}
          <Link href="/dashboard/licitacion">
            <div className="bg-engineering-navy dark:bg-slate-800 rounded-2xl p-5 text-white relative overflow-hidden group cursor-pointer hover:shadow-xl transition-shadow border border-engineering-navy/10 dark:border-slate-700">
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                  <span className="text-[9px] font-black uppercase tracking-[0.3em] text-white/50">Mercado Publico</span>
                </div>
                <p className="text-sm font-black uppercase tracking-tight leading-tight">Licitaciones</p>
                <p className="text-[10px] text-white/40 uppercase tracking-widest mt-1">Compatibles con tu perfil tecnico</p>
                <div className="flex items-center gap-1.5 mt-4 text-[10px] font-black uppercase tracking-widest text-white/50 group-hover:text-white transition-colors">
                  <span>Ver Licitaciones</span>
                  <ArrowUpRight size={12} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </div>
              <Gavel size={70} className="absolute -right-3 -bottom-3 text-white/5" />
            </div>
          </Link>

          {/* Quick links */}
          <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen size={13} className="text-slate-400" />
              <h3 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Normativas</h3>
            </div>
            <div className="space-y-0.5">
              {QUICK_LINKS.map((link) => (
                <Link key={link.name} href={link.href}>
                  <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group cursor-pointer">
                    <FileText size={11} className="text-slate-300 dark:text-slate-600 flex-shrink-0" />
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide truncate group-hover:text-engineering-navy dark:group-hover:text-slate-200 transition-colors">{link.name}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
