"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import type { Trabajador } from "@/types/rrhh";
import TrabajadoresGrid from "@/components/rrhh/TrabajadoresGrid";
import { Users, Briefcase, CalendarClock } from "lucide-react";

// Un ErrorBoundary básico local para cumplir con las reglas (lo ideal es usar error.tsx en Next.js App Router, pero agregamos este wrapper para el contenido).
interface ErrorBoundaryProps { children: React.ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error: Error | null; }

class LocalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 text-red-700 rounded-md border border-red-200">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function TrabajadoresModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) return;
    setLoading(true);
    try {
      const data = await RRHHDocumentosRepository.listTrabajadores(organizationId);
      data.sort((a, b) => a.apellidos.localeCompare(b.apellidos));
      setTrabajadores(data);
    } catch (error) {
      console.error("Error cargando trabajadores:", error);
      toast.error("No se pudo cargar la dotación. Intenta recargar la página.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // KPIs reales, calculados sobre la dotación cargada — no hay verificación
  // de Previred/ODI en el modelo de datos todavía, así que no se inventan.
  const kpis = useMemo(() => {
    const activos = trabajadores.filter((t) => t.estado === "activo").length;
    const subcontrato = trabajadores.filter((t) => t.tipoContrato === "subcontrato").length;
    const en30dias = Date.now() + 30 * 24 * 60 * 60 * 1000;
    const porVencer = trabajadores.filter(
      (t) =>
        t.tipoContrato === "plazo_fijo" &&
        t.fechaTermino &&
        t.fechaTermino.toMillis() <= en30dias &&
        t.fechaTermino.toMillis() >= Date.now(),
    ).length;
    return { activos, subcontrato, porVencer };
  }, [trabajadores]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">

      {/* HEADER BENTO KPIs — reales, sobre la dotación cargada */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
              <Users size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Dotación Activa</p>
              <p className="text-3xl font-black tracking-tight mt-1">{loading ? "—" : kpis.activos}</p>
            </div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-zinc-500/20 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-zinc-500/10 text-zinc-500 flex items-center justify-center">
              <Briefcase size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Subcontrato</p>
              <p className="text-3xl font-black tracking-tight mt-1">{loading ? "—" : kpis.subcontrato}</p>
            </div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-amber-500/20 shadow-sm relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-amber-500/5 to-transparent" />
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <CalendarClock size={24} />
            </div>
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-amber-500/80">Contratos por Vencer (30d)</p>
              <p className="text-3xl font-black text-amber-500 tracking-tight mt-1">{loading ? "—" : kpis.porVencer}</p>
            </div>
          </div>
        </div>
      </div>

      <TrabajadoresGrid
        trabajadores={trabajadores}
        loading={loading}
        organizationId={organizationId}
        onChanged={cargar}
      />
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <TrabajadoresModule />
      </div>
    </LocalErrorBoundary>
  );
}
