"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Briefcase, Calendar, Wallet, ShieldCheck, Hash } from "lucide-react";
import type { Trabajador } from "@/types/rrhh";

const TIPO_LABEL: Record<Trabajador["tipoContrato"], string> = {
  indefinido: "Indefinido",
  plazo_fijo: "Plazo Fijo",
  por_faena: "Por Faena",
  subcontrato: "Subcontrato",
};

const ESTADO_LABEL: Record<Trabajador["estado"], { label: string; cls: string }> = {
  activo: { label: "Activo", cls: "text-emerald-500" },
  inactivo: { label: "Inactivo", cls: "text-zinc-500" },
  finiquitado: { label: "Finiquitado", cls: "text-rose-500" },
  licencia: { label: "Licencia", cls: "text-amber-500" },
  suspendido: { label: "Suspendido", cls: "text-amber-500" },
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
  return (
    <AnimatePresence>
      {trabajador && (
        <>
          {/* OVERLAY */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
          />

          {/* DRAWER */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-[var(--bg-base)] border-l border-[var(--border-subtle)] shadow-2xl z-50 flex flex-col"
          >
            {/* HEADER */}
            <div className="p-6 border-b border-[var(--border-subtle)] flex items-start justify-between bg-[var(--bg-surface)]">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0">
                  <span className="text-[16px] font-black">
                    {trabajador.nombres.charAt(0)}
                    {trabajador.apellidos.charAt(0)}
                  </span>
                </div>
                <div>
                  <h2 className="text-[18px] font-black text-[var(--text-primary)] tracking-tight">
                    {trabajador.nombres} {trabajador.apellidos}
                  </h2>
                  <p className="text-[13px] font-mono text-[var(--text-secondary)] mt-1">RUT: {trabajador.rut}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-[var(--bg-elevated)] rounded-full text-[var(--text-muted)] transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* CONTENT SCROLL */}
            <div className="flex-1 overflow-y-auto p-6 space-y-8">

              {/* Estado */}
              <div className="flex items-center gap-2">
                <span className={`text-[12px] font-black uppercase tracking-wider ${ESTADO_LABEL[trabajador.estado].cls}`}>
                  ● {ESTADO_LABEL[trabajador.estado].label}
                </span>
              </div>

              {/* Relación Contractual */}
              <div className="space-y-4">
                <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2 flex items-center gap-2">
                  <Briefcase size={13} /> Relación Contractual
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase">Cargo</p>
                    <p className="text-[13px] font-bold text-[var(--text-primary)] mt-1">{trabajador.cargoId}</p>
                  </div>
                  <div className="bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase">Tipo de Contrato</p>
                    <p className="text-[13px] font-bold text-[var(--text-primary)] mt-1">{TIPO_LABEL[trabajador.tipoContrato]}</p>
                  </div>
                  <div className="bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase flex items-center gap-1.5"><Calendar size={11} /> Fecha Ingreso</p>
                    <p className="text-[13px] font-bold text-[var(--text-primary)] mt-1">{formatFecha(trabajador.fechaIngreso)}</p>
                  </div>
                  <div className="bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase flex items-center gap-1.5"><Wallet size={11} /> Sueldo Base</p>
                    <p className="text-[13px] font-bold text-[var(--text-primary)] mt-1">
                      ${trabajador.sueldoBase.toLocaleString("es-CL")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Previsión */}
              <div className="space-y-4">
                <h3 className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2 flex items-center gap-2">
                  <ShieldCheck size={13} /> Previsión y Seguridad Social
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-[var(--bg-elevated)] p-3 rounded-xl border border-[var(--border-subtle)] text-center">
                    <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">AFP</p>
                    <p className="text-[12px] font-bold text-[var(--text-primary)] mt-1">{trabajador.afp}</p>
                  </div>
                  <div className="bg-[var(--bg-elevated)] p-3 rounded-xl border border-[var(--border-subtle)] text-center">
                    <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Salud</p>
                    <p className="text-[12px] font-bold text-[var(--text-primary)] mt-1 capitalize">{trabajador.prevision}</p>
                  </div>
                  <div className="bg-[var(--bg-elevated)] p-3 rounded-xl border border-[var(--border-subtle)] text-center">
                    <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Mutual</p>
                    <p className="text-[12px] font-bold text-[var(--text-primary)] mt-1 uppercase">{trabajador.mutual}</p>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] flex items-start gap-1.5 leading-relaxed">
                  <Hash size={11} className="shrink-0 mt-0.5" />
                  Verificación de cotizaciones (Previred) y Obligación de Informar (ODI) aún no están automatizadas — el módulo de Integraciones incorporará esto próximamente.
                </p>
              </div>

            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
