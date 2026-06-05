"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronLeft, Bell, CheckCircle2, FileText, Building2, GraduationCap, Search } from "lucide-react";

const FEATURES = [
  {
    icon: Building2,
    titulo: "Manuales MINVU",
    desc: "Colección completa de manuales técnicos del Ministerio de Vivienda: hormigón, albañilería, terminaciones, patologías.",
  },
  {
    icon: FileText,
    titulo: "Manuales MOP",
    desc: "Manuales del Ministerio de Obras Públicas: carreteras, hidráulica, puentes, estudios geotécnicos.",
  },
  {
    icon: GraduationCap,
    titulo: "Guías Prácticas ObraPro",
    desc: "Guías elaboradas por especialistas ObraPro: cálculo paso a paso, tablas de referencia y casos de estudio.",
  },
  {
    icon: Search,
    titulo: "Búsqueda Normativa Inteligente",
    desc: "Motor IA de búsqueda en toda la biblioteca. Encuentra artículos, tablas y fórmulas por texto libre.",
  },
  {
    icon: FileText,
    titulo: "Normas Chilenas NCh",
    desc: "Acceso a fichas técnicas de las normas NCh más relevantes para construcción e ingeniería.",
  },
  {
    icon: BookOpen,
    titulo: "CORFO — Guías Sectoriales",
    desc: "Documentos técnicos y guías de buenas prácticas CORFO para proyectos de construcción.",
  },
];

export default function BibliotecaPage() {
  const [notified, setNotified] = useState(() => {
    if (typeof window === "undefined") return false;
    return !!localStorage.getItem("notify_biblioteca");
  });

  const handleNotify = () => {
    localStorage.setItem("notify_biblioteca", "1");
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
        <div className="h-4 w-px" style={{ background: "var(--border-default)" }} />
        <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
          Biblioteca Técnica
        </span>
      </div>

      {/* Hero */}
      <div className="max-w-2xl mx-auto text-center py-12">
        <div
          className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
          style={{
            background: "rgba(168,85,247,0.12)",
            border: "1px solid rgba(168,85,247,0.25)",
            boxShadow: "0 0 20px rgba(168,85,247,0.1)",
          }}
        >
          <BookOpen size={38} style={{ color: "#a855f7" }} />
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
          Biblioteca Técnica
        </h1>
        <p className="text-sm font-medium leading-relaxed mb-10" style={{ color: "var(--text-secondary)" }}>
          Repositorio centralizado de manuales MINVU, MOP, normas NCh y guías prácticas.
          Búsqueda inteligente con IA para encontrar lo que necesitas en segundos.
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
                style={{ background: "rgba(168,85,247,0.12)" }}
              >
                <f.icon size={16} style={{ color: "#a855f7" }} />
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

        {/* Link a Academia */}
        <div className="flex gap-3 justify-center mb-8 flex-wrap">
          <Link
            href="/dashboard/estudio"
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all hover:scale-105"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              color: "var(--primary)",
            }}
          >
            <GraduationCap size={13} /> Ir a Academia Técnica →
          </Link>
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
          ObraPro Chile · Biblioteca Técnica v1.0 en desarrollo
        </p>
      </div>
    </div>
  );
}
