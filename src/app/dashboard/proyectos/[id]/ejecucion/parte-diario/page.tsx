"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, TrendingUp, Cloud, ChevronRight, CheckCircle2,
  AlertTriangle, Clock, Save, Calendar,
} from "lucide-react";
import { AsistenciaTab } from "./components/AsistenciaTab";
import { AvanceTab }     from "./components/AvanceTab";
import { ClimaTab }      from "./components/ClimaTab";

// ── Tipos ────────────────────────────────────────────────────────────────────
type TabId = "asistencia" | "avance" | "clima";

interface Tab {
  id:    TabId;
  label: string;
  icon:  React.ReactNode;
  badge?: string;
}

// ── Mock data del proyecto (reemplazar con useProyecto() cuando se integre) ──
const MOCK_PROYECTO = {
  id:     "proj_A",
  nombre: "Edificio Los Naranjitos",
  etapa:  "Obra Gruesa",
};

const hoy = new Date();
const fechaHoy = hoy.toLocaleDateString("es-CL", {
  weekday: "long", day: "numeric", month: "long",
});

// ── Tabs ─────────────────────────────────────────────────────────────────────
const TABS: Tab[] = [
  { id: "asistencia", label: "Asistencia", icon: <Users  size={18} />, badge: "12" },
  { id: "avance",     label: "Avance",     icon: <TrendingUp size={18} /> },
  { id: "clima",      label: "Clima",      icon: <Cloud  size={18} /> },
];

// ── Estilos compartidos (Mobile-First, touch-safe, CSS vars) ─────────────────
export const TOUCH_BTN: React.CSSProperties = {
  minHeight: "52px",
  borderRadius: "12px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 700,
  fontSize: "14px",
  letterSpacing: "0.01em",
  transition: "transform 0.1s ease, opacity 0.15s ease",
  border: "none",
  userSelect: "none",
  WebkitTapHighlightColor: "transparent",
};

// ── Página principal ──────────────────────────────────────────────────────────
export default function ParteDiarioPage() {
  const [tabActivo, setTabActivo] = useState<TabId>("asistencia");
  const [guardado, setGuardado] = useState(false);

  const handleGuardar = () => {
    // TODO: persistir en Firestore via partesDiariosService
    setGuardado(true);
    setTimeout(() => setGuardado(false), 2500);
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      {/* ── Header sticky ────────────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-30 px-4 pt-4 pb-2"
        style={{
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }}
      >
        {/* Fecha + proyecto */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <Calendar size={12} style={{ color: "var(--primary)" }} />
              <p style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Parte Diario
              </p>
            </div>
            <h1 style={{ fontSize: "17px", fontWeight: 900, color: "var(--text-primary)", lineHeight: 1.2 }}>
              {MOCK_PROYECTO.nombre}
            </h1>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "2px", textTransform: "capitalize" }}>
              {fechaHoy}
            </p>
          </div>

          {/* Botón Guardar */}
          <motion.button
            whileTap={{ scale: 0.93 }}
            onClick={handleGuardar}
            style={{
              ...TOUCH_BTN,
              minWidth: "100px",
              padding: "0 16px",
              gap: "6px",
              background: guardado
                ? "rgba(22,163,74,0.12)"
                : "var(--primary)",
              color: guardado ? "#16A34A" : "var(--text-inverse)",
              border: guardado ? "1px solid rgba(22,163,74,0.3)" : "none",
              fontSize: "13px",
              flexShrink: 0,
            }}
          >
            {guardado ? (
              <><CheckCircle2 size={15} /> Guardado</>
            ) : (
              <><Save size={15} /> Guardar</>
            )}
          </motion.button>
        </div>

        {/* KPI strip */}
        <div className="flex gap-2 mb-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {[
            { label: "Pres.",  val: "12",  color: "#2D6BE4" },
            { label: "Ausen.", val: "2",   color: "#DC2626" },
            { label: "Avance", val: "44%", color: "#16A34A" },
            { label: "Clima",  val: "☀️",  color: "#F59E0B" },
          ].map((k) => (
            <div
              key={k.label}
              className="flex-shrink-0 rounded-xl px-3 py-2 flex flex-col items-center"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                minWidth: "68px",
              }}
            >
              <span style={{ fontSize: "18px", fontWeight: 900, color: k.color, fontFamily: "var(--font-jetbrains)" }}>
                {k.val}
              </span>
              <span style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                {k.label}
              </span>
            </div>
          ))}
        </div>

        {/* Tab bar */}
        <div
          className="flex gap-1 rounded-xl p-1"
          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)" }}
          role="tablist"
        >
          {TABS.map((tab) => {
            const activo = tabActivo === tab.id;
            return (
              <motion.button
                key={tab.id}
                role="tab"
                aria-selected={activo}
                whileTap={{ scale: 0.96 }}
                onClick={() => setTabActivo(tab.id)}
                style={{
                  flex: 1,
                  minHeight: "44px",
                  borderRadius: "10px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  fontSize: "13px",
                  fontWeight: activo ? 800 : 500,
                  cursor: "pointer",
                  border: "none",
                  transition: "all 0.18s ease",
                  background: activo ? "var(--primary)" : "transparent",
                  color: activo ? "#fff" : "var(--text-muted)",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                {tab.icon}
                <span className="hidden sm:inline">{tab.label}</span>
                {tab.badge && activo && (
                  <span style={{ background: "rgba(255,255,255,0.25)", borderRadius: "20px", fontSize: "10px", padding: "1px 6px", fontWeight: 700 }}>
                    {tab.badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </header>

      {/* ── Contenido ─────────────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-auto px-4 py-4">
        <AnimatePresence mode="wait" initial={false}>
          {tabActivo === "asistencia" && (
            <motion.div key="asistencia" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.15 }}>
              <AsistenciaTab />
            </motion.div>
          )}
          {tabActivo === "avance" && (
            <motion.div key="avance" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.15 }}>
              <AvanceTab />
            </motion.div>
          )}
          {tabActivo === "clima" && (
            <motion.div key="clima" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.15 }}>
              <ClimaTab />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── Footer ────────────────────────────────────────────────────────────── */}
      <footer
        className="sticky bottom-0 px-4 py-3 flex items-center justify-between"
        style={{ background: "var(--bg-surface)", borderTop: "1px solid var(--border-default)", backdropFilter: "blur(12px)" }}
      >
        <div className="flex items-center gap-1.5">
          <Clock size={12} style={{ color: "var(--text-muted)" }} />
          <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-jetbrains)" }}>
            {hoy.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <AlertTriangle size={11} style={{ color: "#F59E0B" }} />
          <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Sin conexión · se sincroniza al reconectar</span>
        </div>
        <ChevronRight size={14} style={{ color: "var(--text-muted)" }} />
      </footer>
    </div>
  );
}
