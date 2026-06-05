"use client";

import { useState } from "react";
import Link from "next/link";
import { Calendar, ChevronLeft, Bell, CheckCircle2, Clock, BarChart3, Milestone, Users, TrendingUp } from "lucide-react";

const FEATURES = [
  {
    icon: Calendar,
    titulo: "Carta Gantt Interactiva",
    desc: "Planificación visual de tareas, hitos y fases de obra. Arrastre y suelte para modificar fechas.",
  },
  {
    icon: BarChart3,
    titulo: "Ruta Crítica (CPM)",
    desc: "Identificación automática del camino crítico. Cálculo de holguras y alertas de retraso.",
  },
  {
    icon: Milestone,
    titulo: "Control de Hitos",
    desc: "Registro de hitos contractuales, estados de avance y alertas de vencimiento.",
  },
  {
    icon: Users,
    titulo: "Gestión de Recursos",
    desc: "Asignación de mano de obra, equipos y materiales por actividad. Histograma de recursos.",
  },
  {
    icon: TrendingUp,
    titulo: "Curva S de Avance",
    desc: "Comparación avance real vs planificado. Indicadores EVM (Earned Value Management).",
  },
];

export default function ProgramacionPage() {
  const [notified, setNotified] = useState(() => {
    if (typeof window === "undefined") return false;
    return !!localStorage.getItem("notify_programacion");
  });

  const handleNotify = () => {
    localStorage.setItem("notify_programacion", "1");
    setNotified(true);
  };

  return (
    <div
      className="min-h-screen p-4 md:p-8 pb-24"
      style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      {/* Header */}
      <div className="flex items-center gap-4 mb-10">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            color: "var(--text-secondary)",
          }}
        >
          <ChevronLeft size={14} /> Dashboard
        </Link>
        <div
          className="h-4 w-px"
          style={{ background: "var(--border-default)" }}
        />
        <span
          className="text-[10px] font-bold uppercase tracking-widest"
          style={{ color: "var(--text-muted)" }}
        >
          Programación de Obra
        </span>
      </div>

      {/* Hero */}
      <div className="max-w-2xl mx-auto text-center py-12">
        <div
          className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
          style={{
            background: "var(--primary-muted)",
            border: "1px solid var(--border-default)",
            boxShadow: "var(--shadow-glow)",
          }}
        >
          <Calendar size={38} style={{ color: "var(--primary)" }} />
        </div>

        <span
          className="px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest mb-5 inline-block"
          style={{ background: "rgba(45,107,228,0.18)", color: "#2D6BE4", border: "1px solid rgba(45,107,228,0.3)" }}
        >
          Próximamente
        </span>

        <h1
          className="text-3xl md:text-4xl font-black uppercase tracking-tight mb-4"
          style={{ color: "var(--text-primary)" }}
        >
          Programación de Obra
        </h1>
        <p className="text-sm font-medium leading-relaxed mb-10" style={{ color: "var(--text-secondary)" }}>
          Planificación integral de proyectos con Carta Gantt, Ruta Crítica y Curva S.
          Gestione el cronograma desde la licitación hasta la recepción final.
        </p>

        {/* Features */}
        <div className="space-y-3 mb-10 text-left">
          {FEATURES.map((f, i) => (
            <div
              key={i}
              className="flex items-start gap-4 p-4 rounded-xl transition-all hover:scale-[1.01]"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                boxShadow: "var(--shadow-card)",
              }}
            >
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: "var(--primary-muted)" }}
              >
                <f.icon size={16} style={{ color: "var(--primary)" }} />
              </div>
              <div>
                <p className="text-sm font-bold mb-0.5" style={{ color: "var(--text-primary)" }}>{f.titulo}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>{f.desc}</p>
              </div>
              <span
                className="ml-auto flex-shrink-0 text-[9px] font-black uppercase px-2 py-1 rounded-md"
                style={{ background: "var(--bg-overlay)", color: "var(--text-muted)" }}
              >
                Pronto
              </span>
            </div>
          ))}
        </div>

        {/* CTA */}
        <button
          onClick={handleNotify}
          disabled={notified}
          className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-black uppercase tracking-widest mx-auto transition-all hover:scale-105 active:scale-95"
          style={{
            background:  notified ? "var(--bg-elevated)" : "var(--primary)",
            color:       notified ? "var(--text-muted)"  : "#ffffff",
            border:      notified ? "1px solid var(--border-default)" : "none",
            cursor:      notified ? "default" : "pointer",
            boxShadow:   notified ? "none" : "var(--shadow-glow)",
          }}
        >
          {notified ? (
            <><CheckCircle2 size={16} /> Notificación registrada</>
          ) : (
            <><Bell size={16} /> Notificarme cuando esté listo</>
          )}
        </button>

        <p className="text-[10px] mt-4" style={{ color: "var(--text-muted)" }}>
          ObraPro Chile · Módulo Programación v1.0 en desarrollo
        </p>
      </div>
    </div>
  );
}
