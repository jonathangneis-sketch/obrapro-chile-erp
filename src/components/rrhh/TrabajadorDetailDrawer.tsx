"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Briefcase, Calendar, Wallet, ShieldCheck, Hash } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Trabajador } from "@/types/rrhh";

const TIPO_LABEL: Record<Trabajador["tipoContrato"], string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo Fijo",
  por_faena: "Por Faena",
  subcontrato: "Subcontrato",
};

const ESTADO_LABEL: Record<Trabajador["estado"], { label: string; cls: string; bg: string }> = {
  activo: { label: "Activo", cls: "text-emerald-500", bg: "bg-emerald-500/10 border-emerald-500/20" },
  inactivo: { label: "Inactivo", cls: "text-zinc-500", bg: "bg-zinc-500/10 border-zinc-500/20" },
  finiquitado: { label: "Finiquitado", cls: "text-rose-500", bg: "bg-rose-500/10 border-rose-500/20" },
  licencia: { label: "Licencia", cls: "text-amber-500", bg: "bg-amber-500/10 border-amber-500/20" },
  suspendido: { label: "Suspendido", cls: "text-amber-500", bg: "bg-amber-500/10 border-amber-500/20" },
};

function formatFecha(ts?: Trabajador["fechaIngreso"]) {
  if (!ts) return "—";
  return ts.toDate().toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });
}

interface Props {
  trabajador: Trabajador | null;
  onClose: () => void;
}

export default function TrabajadorDetailDrawer({ trabajador, onClose }: Props) {
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {trabajador && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          {/* OVERLAY CON BLUR ALTA GAMA */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
          />

          {/* MODAL CENTRAL */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 30, stiffness: 400, mass: 0.8 }}
            className="relative w-full max-w-2xl max-h-[90vh] bg-[var(--bg-surface)] rounded-[2rem] shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            {/* HEADER */}
            <div className="p-8 border-b border-[var(--border-subtle)] flex items-start justify-between bg-[var(--bg-elevated)] relative overflow-hidden">
              {/* Halos decorativos de fondo en el header */}
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-[var(--primary)] rounded-full blur-[80px] opacity-20 pointer-events-none" />
              
              <div className="flex items-center gap-5 relative z-10">
                <div className="w-16 h-16 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0 border border-[var(--primary)]/20 shadow-inner">
                  <span className="text-2xl font-black font-sora">
                    {trabajador.nombres.charAt(0)}
                    {trabajador.apellidos.charAt(0)}
                  </span>
                </div>
                <div>
                  <h2 className="text-2xl font-black font-sora text-[var(--text-primary)] tracking-tight">
                    {trabajador.nombres} {trabajador.apellidos}
                  </h2>
                  <div className="flex items-center gap-3 mt-1.5">
                    <p className="text-[13px] font-mono font-bold text-[var(--text-secondary)]">RUT: {trabajador.rut}</p>
                    <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${ESTADO_LABEL[trabajador.estado].cls} ${ESTADO_LABEL[trabajador.estado].bg}`}>
                      {ESTADO_LABEL[trabajador.estado].label}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2.5 hover:bg-red-500/10 hover:text-red-500 rounded-xl text-[var(--text-muted)] transition-colors relative z-10"
              >
                <X size={20} />
              </button>
            </div>

            {/* CONTENT SCROLL */}
            <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-[var(--bg-surface)]">

              {/* Relación Contractual */}
              <div className="space-y-4">
                <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-3 flex items-center gap-2">
                  <Briefcase size={16} className="text-[var(--primary)]" /> 
                  Relación Contractual
                </h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-[var(--bg-base)] p-5 rounded-2xl border border-[var(--border-subtle)]">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Cargo / Especialidad</p>
                    <p className="text-[15px] font-bold text-[var(--text-primary)] mt-1.5">{trabajador.cargoId}</p>
                  </div>
                  
                  <div className="bg-[var(--bg-base)] p-5 rounded-2xl border border-[var(--border-subtle)]">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Tipo de Contrato</p>
                    <p className="text-[15px] font-bold text-[var(--text-primary)] mt-1.5">{TIPO_LABEL[trabajador.tipoContrato]}</p>
                  </div>
                  
                  <div className="bg-[var(--bg-base)] p-5 rounded-2xl border border-[var(--border-subtle)] flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)]">
                      <Calendar size={18} />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha Ingreso</p>
                      <p className="text-[15px] font-bold text-[var(--text-primary)] mt-0.5">{formatFecha(trabajador.fechaIngreso)}</p>
                    </div>
                  </div>
                  
                  <div className="bg-[var(--bg-base)] p-5 rounded-2xl border border-[var(--border-subtle)] flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                      <Wallet size={18} />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Sueldo Base</p>
                      <p className="text-[16px] font-mono font-bold text-[var(--text-primary)] mt-0.5">
                        ${trabajador.sueldoBase.toLocaleString("es-CL")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Previsión */}
              <div className="space-y-4">
                <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-3 flex items-center gap-2">
                  <ShieldCheck size={16} className="text-[var(--primary)]" /> 
                  Previsión y Seguridad Social
                </h3>
                
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-[var(--bg-base)] p-4 rounded-2xl border border-[var(--border-subtle)] text-center">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">AFP</p>
                    <p className="text-[14px] font-bold text-[var(--text-primary)] mt-1.5">{trabajador.afp}</p>
                  </div>
                  <div className="bg-[var(--bg-base)] p-4 rounded-2xl border border-[var(--border-subtle)] text-center">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Salud</p>
                    <p className="text-[14px] font-bold text-[var(--text-primary)] mt-1.5 capitalize">{trabajador.prevision}</p>
                  </div>
                  <div className="bg-[var(--bg-base)] p-4 rounded-2xl border border-[var(--border-subtle)] text-center">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Mutual</p>
                    <p className="text-[14px] font-bold text-[var(--text-primary)] mt-1.5 uppercase">{trabajador.mutual}</p>
                  </div>
                </div>
                
                <div className="mt-4 p-4 rounded-xl bg-[var(--primary)]/5 border border-[var(--primary)]/10 flex items-start gap-3">
                  <Hash size={16} className="text-[var(--primary)] shrink-0 mt-0.5" />
                  <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                    Verificación de cotizaciones (Previred) y Obligación de Informar (ODI) aún no están automatizadas — el módulo de Integraciones incorporará esto próximamente.
                  </p>
                </div>
              </div>

            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
