"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck, ChevronLeft, Bell, CheckCircle2, FileText, Scale, Building2, MapPin } from "lucide-react";

const FEATURES = [
  {
    icon: FileText,
    titulo: "Formulario 15-1 (Permiso de Edificación)",
    desc: "Generación asistida del Formulario 15-1 DOM. Validación de antecedentes y documentos habilitantes.",
  },
  {
    icon: FileText,
    titulo: "Formulario 15 (Recepción Final)",
    desc: "Tramitación de Certificado de Recepción. Checklist de documentos técnicos y legales.",
  },
  {
    icon: Scale,
    titulo: "CIP — Certificado de Informaciones Previas",
    desc: "Solicitud y análisis del CIP comunal. Verificación de uso de suelo, rasantes y coeficientes.",
  },
  {
    icon: Building2,
    titulo: "Permisos Comunales y Sectoriales",
    desc: "Gestión de permisos DOM, SEREMI, SEC, SASIPA y otros organismos fiscalizadores.",
  },
  {
    icon: MapPin,
    titulo: "OGUC 2026 — Verificación Normativa",
    desc: "Motor de verificación automática contra OGUC vigente. Alertas de incumplimiento por artículo.",
  },
  {
    icon: ShieldCheck,
    titulo: "Expediente Legal Digital",
    desc: "Armado automático del expediente técnico con documentos de especialidades, memorias y planos.",
  },
];

export default function PermisosPage() {
  const [notified, setNotified] = useState(() => {
    if (typeof window === "undefined") return false;
    return !!localStorage.getItem("notify_permisos");
  });

  const handleNotify = () => {
    localStorage.setItem("notify_permisos", "1");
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
          Permisos y Normativa
        </span>
      </div>

      {/* Hero */}
      <div className="max-w-2xl mx-auto text-center py-12">
        <div
          className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6"
          style={{
            background: "rgba(34,197,94,0.12)",
            border: "1px solid rgba(34,197,94,0.25)",
            boxShadow: "0 0 20px rgba(34,197,94,0.1)",
          }}
        >
          <ShieldCheck size={38} style={{ color: "#22c55e" }} />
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
          Permisos y Normativa
        </h1>
        <p className="text-sm font-medium leading-relaxed mb-10" style={{ color: "var(--text-secondary)" }}>
          Gestión integral de permisos DOM y sectoriales. Generación asistida de formularios,
          verificación OGUC y armado del expediente legal del proyecto.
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
                style={{ background: "rgba(34,197,94,0.12)" }}
              >
                <f.icon size={16} style={{ color: "#22c55e" }} />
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

        {/* Links a normativas activas */}
        <div
          className="flex gap-3 justify-center mb-8 flex-wrap"
        >
          <Link
            href="/dashboard/normativas"
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all hover:scale-105"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              color: "var(--primary)",
            }}
          >
            <FileText size={13} /> Ver OGUC 2026 →
          </Link>
          <Link
            href="/dashboard/normativas"
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all hover:scale-105"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              color: "var(--primary)",
            }}
          >
            <Scale size={13} /> Ver Normas Chilenas →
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
          ObraPro Chile · Módulo Permisos v1.0 en desarrollo
        </p>
      </div>
    </div>
  );
}
