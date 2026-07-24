"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, UserPlus, Save, Briefcase, FileText, AlertCircle, Calendar, Hash, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Timestamp } from "firebase/firestore";
import { toast } from "sonner";
import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import type { Trabajador } from "@/types/rrhh";
import { validarRUT } from "@/lib/security/rut";
import { sanitizeRUT, sanitizeString } from "@/lib/security/sanitize";

const rrhhRepo = new RRHHRepository();

const AFPS = ["Capital", "Cuprum", "Habitat", "Modelo", "PlanVital", "ProVida", "Uno"];

interface TrabajadorFormDrawerProps {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}

const ESTADO_INICIAL = {
  nombres: "",
  apellidos: "",
  rut: "",
  nacionalidad: "Chilena",
  cargo: "",
  tipoContrato: "indefinido" as Trabajador["tipoContrato"],
  sueldoBase: "",
  fechaIngreso: "",
  afp: AFPS[0],
  prevision: "fonasa" as Trabajador["prevision"],
  mutual: "achs" as Trabajador["mutual"],
};

export default function TrabajadorFormDrawer({ isOpen, organizationId, onClose, onSaved }: TrabajadorFormDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(ESTADO_INICIAL);

  const set = <K extends keyof typeof ESTADO_INICIAL>(key: K, value: (typeof ESTADO_INICIAL)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) {
      toast.error("No se pudo identificar tu organización. Vuelve a iniciar sesión.");
      return;
    }
    if (!validarRUT(form.rut)) {
      toast.error("El RUT ingresado no es válido (dígito verificador incorrecto).");
      return;
    }
    const sueldo = Number(form.sueldoBase);
    if (!sueldo || sueldo <= 0) {
      toast.error("Ingresa un sueldo base válido.");
      return;
    }
    if (!form.fechaIngreso) {
      toast.error("Ingresa la fecha de ingreso.");
      return;
    }

    const rutId = sanitizeRUT(form.rut).toUpperCase();

    setLoading(true);
    try {
      const data: Omit<Trabajador, "id" | "organizationId" | "_ts"> = {
        rut: rutId,
        nombres: sanitizeString(form.nombres, 100),
        apellidos: sanitizeString(form.apellidos, 100),
        // Sin catálogo de cargos aún — se guarda como texto libre (MVP).
        cargoId: sanitizeString(form.cargo, 100),
        tipoContrato: form.tipoContrato,
        fechaIngreso: Timestamp.fromDate(new Date(`${form.fechaIngreso}T00:00:00`)),
        sueldoBase: sueldo,
        afp: form.afp,
        prevision: form.prevision,
        mutual: form.mutual,
        estado: "activo",
      };
      await rrhhRepo.addTrabajador(organizationId, rutId, data);
      toast.success(`${data.nombres} ${data.apellidos} registrado correctamente.`);
      setForm(ESTADO_INICIAL);
      onSaved();
    } catch (error) {
      console.error("Error guardando trabajador:", error);
      toast.error("No se pudo guardar el trabajador. No se guardó nada — revisa los datos e inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Overlay oscuro de alta gama con más blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
          />

          {/* Drawer Panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300, mass: 0.8 }}
            className="fixed top-0 right-0 h-full w-full max-w-lg bg-[var(--bg-surface)] shadow-[0_0_40px_rgba(0,0,0,0.1)] border-l border-[var(--border-subtle)] z-[101] flex flex-col"
          >
            {/* Header del Drawer (Sticky) */}
            <div className="flex items-center justify-between px-8 py-6 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] sticky top-0 z-10">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shadow-inner">
                  <UserPlus size={22} strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">Alta de Trabajador</h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">Sistema centralizado de Capital Humano</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] rounded-xl transition-all"
              >
                <X size={20} />
              </button>
            </div>

            {/* Formulario Scrolleable */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto flex flex-col">
              <div className="p-8 space-y-10 flex-1">

                {/* SECCIÓN 1: Identificación */}
                <section className="space-y-6">
                  <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                    <FileText size={16} className="text-[var(--primary)]" />
                    <h3 className="text-[13px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                      Identificación Legal
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">Nombres</label>
                      <input
                        type="text"
                        placeholder="Ej. Juan Carlos"
                        required
                        value={form.nombres}
                        onChange={(e) => set("nombres", sanitizeString(e.target.value, 100))}
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">Apellidos</label>
                      <input
                        type="text"
                        placeholder="Ej. Pérez Soto"
                        required
                        value={form.apellidos}
                        onChange={(e) => set("apellidos", sanitizeString(e.target.value, 100))}
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                      />
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">RUT</label>
                      <div className="relative">
                        <Hash size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                        <input
                          type="text"
                          placeholder="12.345.678-9"
                          required
                          value={form.rut}
                          onChange={(e) => set("rut", sanitizeRUT(e.target.value))}
                          className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-3 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* SECCIÓN 2: Contratación */}
                <section className="space-y-6">
                  <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                    <Briefcase size={16} className="text-[var(--primary)]" />
                    <h3 className="text-[13px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                      Datos de Contratación
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">Cargo / Especialidad</label>
                      <input
                        type="text"
                        placeholder="Ej. Trazador Nivel 1"
                        required
                        value={form.cargo}
                        onChange={(e) => set("cargo", e.target.value)}
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">Tipo de Contrato</label>
                      <select
                        value={form.tipoContrato}
                        onChange={(e) => set("tipoContrato", e.target.value as Trabajador["tipoContrato"])}
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                      >
                        <option value="plazo_fijo">Directo (Plazo Fijo)</option>
                        <option value="indefinido">Directo (Indefinido)</option>
                        <option value="por_faena">Directo (Por Obra/Faena)</option>
                        <option value="subcontrato">Subcontrato</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">Sueldo Base ($)</label>
                      <input
                        type="number"
                        placeholder="Ej. 850000"
                        required
                        min={1}
                        value={form.sueldoBase}
                        onChange={(e) => set("sueldoBase", e.target.value)}
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-mono font-bold focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                      />
                    </div>

                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">Fecha de Ingreso</label>
                      <div className="relative">
                        <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                        <input
                          type="date"
                          required
                          value={form.fechaIngreso}
                          onChange={(e) => set("fechaIngreso", e.target.value)}
                          className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* SECCIÓN 3: Previsión */}
                <section className="space-y-6">
                  <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                    <ShieldCheck size={16} className="text-[var(--primary)]" />
                    <h3 className="text-[13px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                      Previsión y Seguridad Social
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">AFP</label>
                      <select
                        value={form.afp}
                        onChange={(e) => set("afp", e.target.value)}
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                      >
                        {AFPS.map((afp) => (
                          <option key={afp} value={afp}>{afp}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">Previsión Salud</label>
                      <select
                        value={form.prevision}
                        onChange={(e) => set("prevision", e.target.value as Trabajador["prevision"])}
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                      >
                        <option value="fonasa">Fonasa</option>
                        <option value="isapre">Isapre</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">Mutual</label>
                      <select
                        value={form.mutual}
                        onChange={(e) => set("mutual", e.target.value as Trabajador["mutual"])}
                        className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm"
                      >
                        <option value="achs">ACHS</option>
                        <option value="ist">IST</option>
                        <option value="isl">ISL</option>
                      </select>
                    </div>
                  </div>
                </section>

                {/* ALERTA INFORMATIVA */}
                <div className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-5 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0">
                    <AlertCircle size={20} />
                  </div>
                  <div>
                    <h4 className="text-[14px] font-bold text-[var(--text-primary)]">Antes de guardar</h4>
                    <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                      El RUT se valida con dígito verificador real y queda como identificador único del trabajador en tu organización. La conexión automática con Previred y la generación de la ficha ODI aún no están implementadas — hoy este formulario solo registra los datos base.
                    </p>
                  </div>
                </div>

              </div>

              {/* FOOTER DEL DRAWER (Sticky Bottom) */}
              <div className="bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] p-6 sticky bottom-0 flex items-center justify-end gap-3 z-10">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center justify-center gap-2 px-8 py-3 text-[13px] font-bold text-white bg-[var(--primary)] hover:bg-blue-600 rounded-xl shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all disabled:opacity-50 min-w-[140px]"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Save size={18} />
                  )}
                  {loading ? "Guardando..." : "Guardar Trabajador"}
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
