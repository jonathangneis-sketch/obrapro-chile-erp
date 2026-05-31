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
import { KpiCard, CyberCard } from "@/components/ui/CyberCard";
import { collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface Project {
  id: string; nombre: string; tipo?: string; region?: string;
  fase?: string; especialidades?: string[];
  actualizadoEn?: { seconds: number } | null;
}
interface DashStats { totalProyectos: number; especialidades: number; loading: boolean; }

function timeAgo(s: number): string {
  const d = Math.floor(Date.now() / 1000) - s;
  if (d < 60) return "Ahora";
  if (d < 3600) return `${Math.floor(d/60)}m`;
  if (d < 86400) return `${Math.floor(d/3600)}h`;
  return `${Math.floor(d/86400)}d`;
}

function getFase(f?: string) {
  if (f === "ejecucion")  return { label: "Ejecucion",  color: "#22c55e", bg: "rgba(34,197,94,0.10)",   border: "rgba(34,197,94,0.20)" };
  if (f === "licitacion") return { label: "Licitacion", color: "#f59e0b", bg: "rgba(245,158,11,0.10)",  border: "rgba(245,158,11,0.20)" };
  return                         { label: "Estudio",    color: "var(--primary)", bg: "var(--primary-muted)", border: "var(--border-default)" };
}

const TOOLS = [
  { name: "Cuadro de Cargas", href: "/dashboard/herramientas/electrico", icon: Zap,         color: "text-yellow-400", bg: "rgba(234,179,8,0.10)",   border: "rgba(234,179,8,0.20)",   desc: "RIC N4" },
  { name: "Agua Potable AP",  href: "/dashboard/herramientas/sanitario", icon: Droplets,    color: "text-cyan-400",   bg: "rgba(34,211,238,0.10)",  border: "rgba(34,211,238,0.20)",  desc: "NCh 2485" },
  { name: "Gas DS 66",        href: "/dashboard/herramientas/gas",       icon: Flame,       color: "text-orange-400", bg: "rgba(251,146,60,0.10)",  border: "rgba(251,146,60,0.20)",  desc: "SEC Chile" },
  { name: "Termico OGUC",     href: "/dashboard/herramientas/termico",   icon: Thermometer, color: "text-red-400",    bg: "rgba(248,113,113,0.10)", border: "rgba(248,113,113,0.20)", desc: "NCh 853" },
  { name: "Normativas",       href: "/dashboard/normativas",             icon: ShieldCheck, color: "text-primary",    bg: "var(--primary-muted)",   border: "var(--border-subtle)",   desc: "RIC/OGUC/RIDDA" },
  { name: "Licitaciones",     href: "/dashboard/licitacion",            icon: Gavel,       color: "text-red-400",    bg: "rgba(239,68,68,0.10)",   border: "rgba(239,68,68,0.20)",   desc: "Mercado Publico" },
];

const NORMATIVAS = [
  { name: "RIC N4 Conductores", pct: 100, color: "var(--primary)" },
  { name: "RIDDA Anexo 3",      pct: 92,  color: "var(--accent)" },
  { name: "OGUC Cap. 4",        pct: 85,  color: "#f59e0b" },
  { name: "DS N66 Gas",         pct: 78,  color: "#f97316" },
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
        const q = query(collection(db, "proyectos"), where("userId","==",user.uid), orderBy("actualizadoEn","desc"), limit(5));
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Project));
        const totalEsp = docs.reduce((a,p) => a+(p.especialidades?.length??0), 0);
        setProjects(docs);
        setStats({ totalProyectos: snap.size, especialidades: totalEsp, loading: false });
      } catch (err) {
        console.error(err);
        setStats(s => ({ ...s, loading: false }));
        toast("No se pudieron cargar los proyectos. Verifica tu conexion.", "error");
      }
    })();
  }, [user, toast]);

  return (
    <div className="space-y-8 pb-16 animate-in">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.3em] mb-1 capitalize"
            style={{ color: "var(--text-muted)", fontFamily: "Inter, sans-serif" }}>
            {currentDate}
          </p>
          <h1 className="text-3xl font-black tracking-tight leading-none"
            style={{ color: "var(--text-primary)", fontFamily: "Sora, sans-serif", letterSpacing: "-0.03em" }}>
            {greeting},{" "}
            <span style={{ color: "var(--primary)" }}>{firstName}</span>
          </h1>
        </div>
        <Link href="/dashboard/proyectos/nuevo">
          <button className="btn-primary flex items-center gap-2">
            <Plus size={14} />
            Nuevo Proyecto
          </button>
        </Link>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Proyectos" sub="en tu cuenta"
          value={stats.loading ? "—" : String(stats.totalProyectos)}
          icon={Briefcase} iconColor="var(--primary)" loading={stats.loading}
        />
        <KpiCard
          label="Especialidades" sub="calculadas"
          value={stats.loading ? "—" : String(stats.especialidades)}
          icon={Cpu} iconColor="var(--accent)" loading={stats.loading}
        />
        <KpiCard
          label="Academia" sub="semestre activo"
          value="8" icon={GraduationCap} iconColor="#a78bfa"
        />
        <KpiCard
          label="Normativas" sub="motores activos"
          value="4" icon={ShieldCheck} iconColor="#22c55e"
        />
      </div>

      {/* ── Herramientas ── */}
      <div>
        <p className="text-[9px] font-black uppercase tracking-[0.4em] mb-3"
          style={{ color: "var(--text-muted)", fontFamily: "Inter, sans-serif" }}>
          Herramientas de Calculo
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {TOOLS.map(tool => (
            <Link key={tool.name} href={tool.href}>
              <CyberCard className="p-4 flex flex-col gap-3 cursor-pointer h-full">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110"
                  style={{ background: tool.bg, border: `1px solid ${tool.border}` }}>
                  <tool.icon size={16} className={tool.color} />
                </div>
                <div>
                  <p className="text-[11px] font-bold leading-tight"
                    style={{ color: "var(--text-primary)", fontFamily: "Inter, sans-serif" }}>
                    {tool.name}
                  </p>
                  <p className="text-[9px] uppercase tracking-wider mt-0.5"
                    style={{ color: "var(--text-muted)" }}>
                    {tool.desc}
                  </p>
                </div>
              </CyberCard>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Main + Sidebar ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* Left */}
        <div className="lg:col-span-8 space-y-4">

          {/* Proyectos recientes */}
          <div className="card-enterprise overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-4 pb-3"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-tight"
                  style={{ color: "var(--text-primary)", fontFamily: "Sora, sans-serif" }}>
                  Proyectos Recientes
                </h2>
                <p className="text-[9px] uppercase tracking-widest mt-0.5"
                  style={{ color: "var(--text-muted)" }}>
                  Ultimas actualizaciones
                </p>
              </div>
              <Link href="/dashboard/proyectos">
                <button className="btn-ghost text-[9px] px-3 py-1.5 flex items-center gap-1">
                  Ver todos <ArrowUpRight size={11} />
                </button>
              </Link>
            </div>

            <div>
              {stats.loading ? (
                Array.from({length:3}).map((_,i) => (
                  <div key={i} className="px-5 py-3 flex items-center gap-4 animate-pulse"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <div className="w-9 h-9 rounded-xl flex-shrink-0" style={{ background: "var(--bg-elevated)" }} />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 rounded w-2/5" style={{ background: "var(--bg-elevated)" }} />
                      <div className="h-2 rounded w-1/4" style={{ background: "var(--bg-subtle)" }} />
                    </div>
                  </div>
                ))
              ) : projects.length === 0 ? (
                <div className="px-5 py-12 flex flex-col items-center gap-4 text-center">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)" }}>
                    <FolderOpen size={20} style={{ color: "var(--text-muted)" }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold" style={{ color: "var(--text-secondary)", fontFamily: "Sora, sans-serif" }}>
                      Sin proyectos aun
                    </p>
                    <p className="text-[10px] mt-1" style={{ color: "var(--text-muted)" }}>
                      Crea tu primer proyecto para comenzar
                    </p>
                  </div>
                  <Link href="/dashboard/proyectos/nuevo">
                    <button className="btn-primary text-[10px] px-4 py-2">Crear Proyecto</button>
                  </Link>
                </div>
              ) : projects.map(p => {
                const fase = getFase(p.fase);
                const upd = p.actualizadoEn?.seconds ? timeAgo(p.actualizadoEn.seconds) : "—";
                return (
                  <Link key={p.id} href={`/dashboard/proyectos/${p.id}`}>
                    <div className="px-5 py-3 flex items-center gap-4 transition-all cursor-pointer"
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                      onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = "var(--bg-subtle)"; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = "transparent"; }}>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: "var(--primary-muted)", border: "1px solid var(--border-subtle)" }}>
                        <Briefcase size={15} style={{ color: "var(--primary)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-bold truncate"
                          style={{ color: "var(--text-primary)", fontFamily: "Inter, sans-serif" }}>
                          {p.nombre}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{p.tipo || "Sin tipo"}</span>
                          {p.region && <><span style={{ color: "var(--border-default)" }}>·</span>
                          <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{p.region}</span></>}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full hidden sm:inline"
                          style={{ background: fase.bg, color: fase.color, border: `1px solid ${fase.border}` }}>
                          {fase.label}
                        </span>
                        <div className="flex items-center gap-1 text-[9px]" style={{ color: "var(--text-muted)" }}>
                          <Clock size={9} /><span>{upd}</span>
                        </div>
                        <ChevronRight size={13} style={{ color: "var(--border-default)" }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Academia */}
          <Link href="/dashboard/estudio">
            <CyberCard glowColor="rgba(167,139,250,0.15)" className="p-4 flex items-center gap-4 cursor-pointer">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(167,139,250,0.12)", border: "1px solid rgba(167,139,250,0.20)" }}>
                <GraduationCap size={18} className="text-violet-400" />
              </div>
              <div className="flex-1">
                <p className="text-[13px] font-bold" style={{ color: "var(--text-primary)", fontFamily: "Inter, sans-serif" }}>
                  Academia
                </p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                  Malla curricular · Tutor IA · GPA
                </p>
              </div>
              <ChevronRight size={14} style={{ color: "var(--text-muted)" }} />
            </CyberCard>
          </Link>
        </div>

        {/* Right panel */}
        <div className="lg:col-span-4 space-y-4">

          {/* Cobertura normativa */}
          <CyberCard className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck size={13} style={{ color: "var(--primary)" }} />
              <h3 className="text-[10px] font-black uppercase tracking-widest"
                style={{ color: "var(--text-secondary)", fontFamily: "Inter, sans-serif" }}>
                Cobertura Normativa
              </h3>
            </div>
            <div className="space-y-3.5">
              {NORMATIVAS.map(n => (
                <div key={n.name} className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-medium" style={{ color: "var(--text-muted)", fontFamily: "Inter, sans-serif" }}>
                      {n.name}
                    </span>
                    <span className="text-[10px] font-black font-mono" style={{ color: n.color }}>
                      {n.pct}%
                    </span>
                  </div>
                  <div className="progress-enterprise">
                    <div className="progress-enterprise-fill"
                      style={{ width: `${n.pct}%`, background: n.color, boxShadow: `0 0 6px ${n.color}40` }} />
                  </div>
                </div>
              ))}
            </div>
          </CyberCard>

          {/* Licitaciones CTA */}
          <Link href="/dashboard/licitacion">
            <CyberCard glowColor="rgba(239,68,68,0.15)" className="p-5 cursor-pointer relative overflow-hidden">
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-1.5 h-1.5 rounded-full animate-glow-pulse" style={{ background: "#22c55e" }} />
                  <span className="text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: "var(--text-muted)" }}>
                    Mercado Publico
                  </span>
                </div>
                <p className="text-[13px] font-black uppercase tracking-tight"
                  style={{ color: "var(--text-primary)", fontFamily: "Sora, sans-serif" }}>
                  Licitaciones
                </p>
                <p className="text-[10px] mt-1" style={{ color: "var(--text-muted)" }}>
                  Compatibles con tu perfil tecnico
                </p>
                <div className="flex items-center gap-1.5 mt-4 text-[10px] font-black uppercase tracking-widest transition-colors"
                  style={{ color: "var(--primary)" }}>
                  <span>Ver Licitaciones</span>
                  <ArrowUpRight size={11} />
                </div>
              </div>
              <Gavel size={60} className="absolute -right-3 -bottom-3 opacity-5" />
            </CyberCard>
          </Link>

          {/* Quick links */}
          <CyberCard className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen size={12} style={{ color: "var(--text-muted)" }} />
              <h3 className="text-[9px] font-black uppercase tracking-widest"
                style={{ color: "var(--text-muted)", fontFamily: "Inter, sans-serif" }}>
                Normativas
              </h3>
            </div>
            <div className="space-y-0.5">
              {[
                "RIC N4 Instalaciones Electricas",
                "OGUC Ordenanza General",
                "RIDDA Agua Potable",
                "DS N66 Gas Domiciliario",
              ].map(name => (
                <Link key={name} href="/dashboard/normativas">
                  <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-all"
                    style={{ borderRadius: "var(--radius-md)" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = "var(--bg-subtle)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = "transparent"; }}>
                    <FileText size={10} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
                    <span className="text-[10px] font-medium truncate"
                      style={{ color: "var(--text-secondary)", fontFamily: "Inter, sans-serif" }}>
                      {name}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </CyberCard>
        </div>
      </div>
    </div>
  );
}
