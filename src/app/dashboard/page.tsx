"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Bell, Search, ChevronDown, Building2, MapPin, User, Calendar, HardHat } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { KpiFooter }          from "@/components/dashboard/KpiFooter";
import { ModuleProgress }      from "@/components/dashboard/ModuleProgress";
import { ActiveAlerts }        from "@/components/dashboard/ActiveAlerts";
import { UpcomingActivities }  from "@/components/dashboard/UpcomingActivities";
import { ProjectViewer }       from "@/components/dashboard/ProjectViewer";
import { AcademiaIA }          from "@/components/dashboard/AcademiaIA";
import { QuickAccess }         from "@/components/dashboard/QuickAccess";

// ─────────────────────────────────────────────────────────────────────────────
// Shared styles
// ─────────────────────────────────────────────────────────────────────────────

const glassCard: React.CSSProperties = {
  background: "rgba(255,255,255,0.92)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  border: "1px solid rgba(226,232,240,0.8)",
  borderRadius: "12px",
  boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)",
};

// ─────────────────────────────────────────────────────────────────────────────
// Tipo del proyecto activo
// ─────────────────────────────────────────────────────────────────────────────

interface ProyectoActivo {
  id: string;
  nombre: string;
  cliente?: string;
  direccion?: string;
  tipo?: string;
  inicio?: string;
  termino?: string;
  jefe?: string;
  estado?: string;
  region?: string;
}

const SEMAFORO = [
  { name: "Permiso de Edificación",    status: "Aprobado",    color: "#16A34A" },
  { name: "Revisión Estructural",      status: "En revisión", color: "#D97706" },
  { name: "Instalación Eléctrica (RIC)", status: "Pendiente", color: "#DC2626" },
  { name: "Instalación de Gas",        status: "Pendiente",   color: "#DC2626" },
  { name: "Certificado de Recepción",  status: "No Iniciado", color: "#9CA3AF" },
];

// ─────────────────────────────────────────────────────────────────────────────
// CardShell — wrapper with title + optional subtitle
// ─────────────────────────────────────────────────────────────────────────────

function CardShell({
  title, subtitle, link, children, className = "",
}: {
  title: string;
  subtitle?: string;
  link?: { label: string; href: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col p-5 ${className}`} style={glassCard}>
      <div className="flex items-start justify-between mb-4 flex-shrink-0">
        <div>
          <h3 className="text-[13px] font-bold" style={{ color: "#1E3A5F" }}>
            {title}
          </h3>
          {subtitle && (
            <p className="text-[10px] mt-0.5" style={{ color: "#94A3B8" }}>
              {subtitle}
            </p>
          )}
        </div>
        {link && (
          <Link
            href={link.href}
            className="text-[10px] font-semibold hover:underline flex-shrink-0"
            style={{ color: "#2D6BE4" }}
          >
            {link.label} →
          </Link>
        )}
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuth();
  const firstName = user?.displayName?.split(" ")[0] ?? "Jonathan";
  const initials  = firstName.charAt(0).toUpperCase();

  // ── Proyecto activo ────────────────────────────────────────────────────────
  const [project, setProject] = useState<ProyectoActivo | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("obraproActiveProject");
      if (raw) setProject(JSON.parse(raw) as ProyectoActivo);
    } catch { /* ignore */ }
  }, []);

  const nombreProyecto = project?.nombre ?? "Sin proyecto activo";
  const estadoProyecto = project?.estado ?? "—";
  const infoItems = [
    { icon: User,      label: "Cliente",          value: project?.cliente   ?? "—" },
    { icon: MapPin,    label: "Dirección",         value: project?.direccion ?? "—" },
    { icon: Building2, label: "Tipo",              value: project?.tipo      ?? "—" },
    { icon: Calendar,  label: "Inicio",            value: project?.inicio    ?? "—" },
    { icon: Calendar,  label: "Término",           value: project?.termino   ?? "—" },
    { icon: HardHat,   label: "Jefe de Proyecto",  value: project?.jefe      ?? "—" },
  ];

  return (
    <div className="flex flex-col min-h-full">

      {/* ── SECCIÓN 1: Topbar ─────────────────────────────────────────────── */}
      <header
        className="flex items-center gap-4 px-5 flex-shrink-0 sticky top-0 z-10"
        style={{
          height: "56px",
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #E2E8F0",
        }}
      >
        {/* Left: Title */}
        <div className="flex-shrink-0">
          <h1 className="text-[16px] font-bold leading-none" style={{ color: "#1E3A5F" }}>
            Centro de Operaciones
          </h1>
          <p className="text-[11px] mt-0.5" style={{ color: "#9CA3AF" }}>
            Vista General del Proyecto
          </p>
        </div>

        {/* Center: Search */}
        <div className="flex-1 flex justify-center">
          <div
            className="flex items-center gap-2 w-full max-w-xs px-3 py-2 rounded-lg"
            style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}
          >
            <Search size={14} style={{ color: "#94A3B8" }} className="flex-shrink-0" />
            <input
              type="text"
              placeholder="Buscar en ObraPro..."
              className="flex-1 bg-transparent text-[12px] outline-none"
              style={{ color: "#374151" }}
            />
          </div>
        </div>

        {/* Right: Notifications + User */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Bell with badge */}
          <button
            className="relative w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:bg-slate-100"
            style={{ color: "#64748B" }}
          >
            <Bell size={17} />
            <span
              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full text-white text-[8px] font-bold flex items-center justify-center"
              style={{ background: "#DC2626" }}
            >
              2
            </span>
          </button>

          {/* User info */}
          <button className="flex items-center gap-2 transition-opacity hover:opacity-80">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-[12px] font-bold text-white"
              style={{ background: "#2D6BE4" }}
            >
              {initials}
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-[12px] font-semibold leading-none" style={{ color: "#1E3A5F" }}>
                {firstName} R.
              </p>
              <p className="text-[9px] mt-0.5" style={{ color: "#94A3B8" }}>
                Administrador
              </p>
            </div>
            <ChevronDown size={12} style={{ color: "#94A3B8" }} />
          </button>
        </div>
      </header>

      {/* ── Content ──────────────────────────────────────────────────────── */}
      <div className="flex-1 p-6">
        <div className="space-y-5">

          {/* ── SECCIÓN 2: Hero del proyecto ─────────────────────────────── */}
          <div className="p-5" style={glassCard}>
            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_240px] gap-6">

              {/* Col 1: Image placeholder */}
              <div
                className="rounded-xl flex flex-col items-center justify-center gap-3 relative overflow-hidden"
                style={{ background: "#E8EDF5", minHeight: "160px", borderRadius: "10px" }}
              >
                <div
                  className="absolute inset-0 opacity-15"
                  style={{
                    backgroundImage: "linear-gradient(rgba(45,107,228,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(45,107,228,0.4) 1px, transparent 1px)",
                    backgroundSize: "16px 16px",
                  }}
                />
                <span className="text-4xl relative">🏠</span>
                <p className="text-[11px] font-bold text-center relative px-4" style={{ color: "#475569" }}>
                  {nombreProyecto}
                </p>
              </div>

              {/* Col 2: Project details */}
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <h2 className="text-[18px] font-bold" style={{ color: "#1E3A5F" }}>
                    {nombreProyecto}
                  </h2>
                  {!project && (
                    <Link
                      href="/dashboard/proyectos"
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold flex-shrink-0 hover:opacity-80 transition-opacity"
                      style={{ background: "#FEF3C7", color: "#D97706" }}
                    >
                      Seleccionar proyecto →
                    </Link>
                  )}
                  {project && (
                    <span
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold flex-shrink-0"
                      style={{ background: "#DBEAFE", color: "#1D4ED8" }}
                    >
                      {estadoProyecto}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                  {infoItems.map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-start gap-2">
                      <div
                        className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5"
                        style={{ background: "#EEF4FF" }}
                      >
                        <Icon size={12} style={{ color: "#2D6BE4" }} />
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#94A3B8" }}>
                          {label}
                        </p>
                        <p className="text-[12px] font-medium mt-0.5" style={{ color: "#374151" }}>
                          {value}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Col 3: Semáforo Normativo */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[13px] font-bold" style={{ color: "#1E3A5F" }}>
                    Semáforo Normativo
                  </h3>
                  <Link href="#" className="text-[10px] font-semibold hover:underline" style={{ color: "#2D6BE4" }}>
                    Ver detalle →
                  </Link>
                </div>

                <div className="space-y-3">
                  {SEMAFORO.map((item) => (
                    <div key={item.name} className="flex items-center gap-2.5">
                      <div
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ background: item.color, boxShadow: `0 0 4px ${item.color}60` }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-medium truncate" style={{ color: "#374151" }}>
                          {item.name}
                        </p>
                        <p className="text-[9px] mt-0.5" style={{ color: item.color }}>
                          {item.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ── SECCIÓN 3: Fila media ─────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <CardShell title="Estado por Módulo" subtitle="Progreso general del proyecto">
              <ModuleProgress />
            </CardShell>

            <CardShell title="Alertas Activas" subtitle="3 alertas requieren atención">
              <ActiveAlerts />
            </CardShell>

            <CardShell title="Próximas Actividades" subtitle="5 actividades programadas">
              <UpcomingActivities />
            </CardShell>
          </div>

          {/* ── SECCIÓN 4: Fila inferior ──────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <CardShell title="Vista General del Proyecto" subtitle="Modelo 3D y Planos">
              <ProjectViewer />
            </CardShell>

            <CardShell title="Academia IA" subtitle="Tu asistente inteligente">
              <AcademiaIA />
            </CardShell>

            <CardShell title="Accesos Rápidos">
              <QuickAccess />
            </CardShell>
          </div>

          {/* Problema 4: padding-bottom 80px para que el KpiFooter no tape el último elemento */}
          <div className="h-20" />
        </div>
      </div>

      {/* ── SECCIÓN 5: Footer KPIs — sticky bottom con border-top ─────────── */}
      <div
        className="sticky bottom-0 z-10"
        style={{ borderTop: "1px solid #E2E8F0", background: "rgba(255,255,255,0.97)" }}
      >
        <KpiFooter />
      </div>
    </div>
  );
}
