"use client";

import React, { useState, useEffect } from "react";
import {
  Briefcase, GraduationCap, Cpu, ShieldCheck,
  Zap, Droplets, Flame, Thermometer, ChevronRight,
  FolderOpen, Plus, ArrowUpRight, Clock, Gavel,
  Calculator, BarChart3, Ruler, Building2, Mountain,
  MessageSquare, BookOpen,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface Project {
  id: string; nombre: string; tipo?: string; region?: string;
  fase?: string; especialidades?: string[];
  actualizadoEn?: { seconds: number } | null;
}

function timeAgo(s: number): string {
  const d = Math.floor(Date.now() / 1000) - s;
  if (d < 60) return "ahora";
  if (d < 3600) return `${Math.floor(d / 60)}m`;
  if (d < 86400) return `${Math.floor(d / 3600)}h`;
  return `${Math.floor(d / 86400)}d`;
}

function getFase(f?: string) {
  if (f === "ejecucion")  return { dot: "bg-emerald-400", label: "Ejecución" };
  if (f === "licitacion") return { dot: "bg-amber-400",   label: "Licitación" };
  return                         { dot: "bg-blue-400",    label: "Estudio" };
}

// Solo 2 grupos de herramientas, color neutro uniforme
const HERRAMIENTAS = [
  { label: "Eléctrico",      href: "/dashboard/herramientas/electrico",       icon: Zap,         norm: "RIC N°4" },
  { label: "Gas",            href: "/dashboard/herramientas/gas",             icon: Flame,       norm: "DS N°66" },
  { label: "Agua Potable",   href: "/dashboard/herramientas/sanitario",       icon: Droplets,    norm: "NCh 2485" },
  { label: "Alcantarillado", href: "/dashboard/herramientas/alcantarillado",  icon: Droplets,    norm: "RIDDA" },
  { label: "Térmico",        href: "/dashboard/herramientas/termico",         icon: Thermometer, norm: "NCh 853" },
  { label: "Cubicaciones",   href: "/dashboard/herramientas/cubicaciones",    icon: Ruler,       norm: "NCh 353" },
  { label: "APU",            href: "/dashboard/herramientas/apu",             icon: Calculator,  norm: "NCh 1156" },
  { label: "Presupuesto",    href: "/dashboard/herramientas/presupuesto",     icon: BarChart3,   norm: "IVA 19%" },
  { label: "Estructural",    href: "/dashboard/herramientas/estructural",     icon: Building2,   norm: "NCh 430" },
  { label: "M. de Suelos",   href: "/dashboard/herramientas/mecanica-suelos", icon: Mountain,    norm: "NCh 1508" },
];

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
        setProjects(docs);
        setStats({
          totalProyectos: snap.size,
          especialidades: docs.reduce((a, p) => a + (p.especialidades?.length ?? 0), 0),
        });
      } catch {
        toast("No se pudieron cargar los proyectos", "error");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, toast]);

  return (
    <div className="space-y-8 pb-16 max-w-5xl mx-auto">

      {/* ── HEADER ── */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <p className="text-xs text-slate-500 mb-1 capitalize">
            {new Date().toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="text-3xl font-bold text-slate-100 tracking-tight">
            {greeting}, <span className="text-engineering-red">{firstName}</span>
          </h1>
        </div>
        <Link href="/dashboard/proyectos/nuevo">
          <button className="flex items-center gap-2 px-5 py-2.5 bg-engineering-red hover:bg-red-600 text-white rounded-xl font-semibold text-sm transition-colors">
            <Plus size={16} />
            Nuevo Proyecto
          </button>
        </Link>
      </div>

      {/* ── KPIs — 4 en fila, diseño limpio ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Proyectos",    value: loading ? "—" : String(stats.totalProyectos), sub: "en tu cuenta",       icon: Briefcase,    href: "/dashboard/proyectos" },
          { label: "Especialidades", value: loading ? "—" : String(stats.especialidades), sub: "calculadas",      icon: Cpu,          href: "/dashboard/proyectos" },
          { label: "Planillas",    value: "10",                                           sub: "calculadores",     icon: ShieldCheck,  href: "/dashboard/herramientas" },
          { label: "Academia IA",  value: "↗",                                           sub: "tutor disponible", icon: GraduationCap, href: "/dashboard/estudio" },
        ].map(kpi => (
          <Link key={kpi.label} href={kpi.href}>
            <div className="group p-5 rounded-2xl bg-slate-800/50 border border-slate-700/40 hover:border-slate-600/60 hover:bg-slate-700/50 transition-all cursor-pointer">
              <div className="flex items-start justify-between mb-3">
                <kpi.icon size={18} className="text-slate-500 group-hover:text-slate-300 transition-colors" />
                <ArrowUpRight size={13} className="text-slate-700 group-hover:text-slate-400 transition-colors" />
              </div>
              <p className="text-2xl font-bold text-slate-100">{kpi.value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{kpi.label}</p>
              <p className="text-[10px] text-slate-700 mt-0.5">{kpi.sub}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* ── CUERPO PRINCIPAL ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        {/* ── COLUMNA PRINCIPAL (3/5) ── */}
        <div className="lg:col-span-3 space-y-6">

          {/* Proyectos recientes */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-300">Proyectos recientes</h2>
              <Link href="/dashboard/proyectos" className="text-xs text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1">
                Ver todos <ArrowUpRight size={11} />
              </Link>
            </div>
            <div className="rounded-2xl border border-slate-700/40 overflow-hidden divide-y divide-white/5">
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="px-4 py-3.5 flex items-center gap-3 animate-pulse">
                    <div className="w-8 h-8 bg-slate-700/50 rounded-xl shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-2.5 bg-slate-700/50 rounded w-2/5" />
                      <div className="h-2 bg-slate-800/50 rounded w-1/4" />
                    </div>
                  </div>
                ))
              ) : projects.length === 0 ? (
                <div className="px-4 py-10 flex flex-col items-center gap-3 text-center">
                  <FolderOpen size={28} className="text-slate-700" />
                  <div>
                    <p className="text-sm text-slate-400 font-medium">Sin proyectos aún</p>
                    <p className="text-xs text-slate-600 mt-0.5">Crea tu primer proyecto para comenzar</p>
                  </div>
                  <Link href="/dashboard/proyectos/nuevo">
                    <button className="mt-1 px-4 py-2 bg-engineering-red hover:bg-red-600 text-white rounded-lg text-xs font-medium transition-colors">
                      Crear Proyecto
                    </button>
                  </Link>
                </div>
              ) : (
                projects.map(p => {
                  const fase = getFase(p.fase);
                  const ago = p.actualizadoEn?.seconds ? timeAgo(p.actualizadoEn.seconds) : "—";
                  return (
                    <Link key={p.id} href={`/dashboard/proyectos/${p.id}`}>
                      <div className="px-4 py-3.5 flex items-center gap-3 hover:bg-slate-800/50 transition-colors group cursor-pointer">
                        <div className="w-8 h-8 rounded-xl bg-slate-800/50 flex items-center justify-center shrink-0">
                          <Briefcase size={14} className="text-slate-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-200 truncate">{p.nombre}</p>
                          <p className="text-xs text-slate-600 truncate mt-0.5">{p.tipo || "Sin tipo"}{p.region ? ` · ${p.region}` : ""}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="hidden sm:flex items-center gap-1.5">
                            <div className={cn("w-1.5 h-1.5 rounded-full", fase.dot)} />
                            <span className="text-xs text-slate-500">{fase.label}</span>
                          </div>
                          <span className="text-xs text-slate-700 flex items-center gap-1">
                            <Clock size={10} /> {ago}
                          </span>
                          <ChevronRight size={13} className="text-slate-700 group-hover:text-slate-400 transition-colors" />
                        </div>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </section>

          {/* Herramientas — grilla simple sin colores */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-300">Planillas de cálculo</h2>
              <Link href="/dashboard/herramientas" className="text-xs text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1">
                Ver todas <ArrowUpRight size={11} />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
              {HERRAMIENTAS.map(h => (
                <Link key={h.href} href={h.href}>
                  <div className="group p-3 rounded-xl bg-slate-800/50 border border-slate-700/40 hover:border-slate-600/60 hover:bg-slate-700/50 transition-all cursor-pointer">
                    <h.icon size={16} className="text-slate-500 group-hover:text-slate-300 mb-2 transition-colors" />
                    <p className="text-xs font-medium text-slate-300 leading-tight">{h.label}</p>
                    <p className="text-[10px] text-slate-600 mt-0.5">{h.norm}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* ── COLUMNA LATERAL (2/5) ── */}
        <div className="lg:col-span-2 space-y-4">

          {/* NotebookLM */}
          <div className="rounded-2xl border border-slate-700/40 bg-slate-800/30 p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <p className="text-xs text-slate-500">Consultor IA · NotebookLM</p>
            </div>
            <MessageSquare size={20} className="text-slate-500 mb-3" />
            <p className="text-sm font-medium text-slate-200 mb-1">Pregunta sobre normativas</p>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">Grounded en tus cuadernos de estudio. Respuestas con fuente citada.</p>

            <div className="space-y-1.5 mb-4">
              {[
                { q: "¿Cómo calcular conductor para 3500W?", url: "https://notebooklm.google.com/notebook/0f591ead-7305-4644-9b7e-2cfdd2ecc55f" },
                { q: "Estanque reserva — RIDDA Art. 5.3", url: "https://notebooklm.google.com/notebook/78de744d-9484-4e35-a847-59e43d7678f9" },
                { q: "Factor simultaneidad Gas DS 66", url: "https://notebooklm.google.com/notebook/78de744d-9484-4e35-a847-59e43d7678f9" },
              ].map(({ q, url }) => (
                <a key={q} href={url} target="_blank" rel="noopener noreferrer">
                  <div className="px-3 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700/40 hover:border-slate-600/60 transition-all cursor-pointer">
                    <p className="text-xs text-slate-400 hover:text-slate-200 transition-colors">{q}</p>
                  </div>
                </a>
              ))}
            </div>

            <a href="https://notebooklm.google.com/notebook/78de744d-9484-4e35-a847-59e43d7678f9" target="_blank" rel="noopener noreferrer">
              <button className="w-full py-2.5 bg-slate-700/50 hover:bg-white/12 border border-slate-700/50 text-slate-300 rounded-lg text-xs font-medium transition-all">
                Abrir NotebookLM →
              </button>
            </a>
          </div>

          {/* Accesos directos */}
          <div className="rounded-2xl border border-slate-700/40 bg-slate-800/30 p-5">
            <p className="text-xs font-medium text-slate-400 mb-3">Accesos directos</p>
            <div className="space-y-1">
              {[
                { label: "Licitaciones",  href: "/dashboard/licitacion",  icon: Gavel },
                { label: "Normativas",    href: "/dashboard/normativas",   icon: BookOpen },
                { label: "Academia IA",   href: "/dashboard/estudio",      icon: GraduationCap },
                { label: "Mi Perfil",     href: "/dashboard/perfil",       icon: ShieldCheck },
              ].map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href}>
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-800/50 transition-colors group cursor-pointer">
                    <Icon size={14} className="text-slate-600 group-hover:text-slate-400 transition-colors shrink-0" />
                    <span className="text-sm text-slate-400 group-hover:text-slate-200 transition-colors">{label}</span>
                    <ChevronRight size={12} className="text-slate-700 group-hover:text-slate-500 ml-auto transition-colors" />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Footer normativo — mínimo */}
          <p className="text-[10px] text-slate-700 leading-relaxed px-1">
            RIC N°4 · DS N°66 · NCh 2485 · NCh 853 · NCh 430 · NCh 1508 · NCh 1156 · OGUC · DS N°61
          </p>
        </div>
      </div>
    </div>
  );
}
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 