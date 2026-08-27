"use client";

import React, { useState } from "react";
import { X, Mail, ShieldAlert, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

interface EmailChangeModalProps {
  onClose: () => void;
  currentEmail: string;
}

export function EmailChangeModal({ onClose, currentEmail }: EmailChangeModalProps) {
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail || !password) {
      toast.error("Por favor completa todos los campos.");
      return;
    }

    setIsSubmitting(true);
    // Simulate secure API call
    setTimeout(() => {
      setIsSubmitting(false);
      toast.success("Te hemos enviado un correo de verificación a tu nueva dirección.");
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl overflow-hidden border border-[var(--border-subtle)]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-[14px] font-black uppercase tracking-widest text-[var(--text-primary)]">
            Cambiar Correo
          </h2>
          <button 
            onClick={onClose}
            className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[var(--text-secondary)] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          
          <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex gap-3 items-start">
            <ShieldAlert size={18} className="text-amber-500 shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
              Por razones de seguridad, debes confirmar tu contraseña para realizar este cambio. Se enviará un enlace de verificación a la nueva dirección.
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-2">
                Correo Actual
              </label>
              <div className="w-full bg-zinc-50 dark:bg-zinc-800/50 border border-[var(--border-default)] rounded-xl px-4 py-3 text-[13px] font-bold text-[var(--text-secondary)]">
                {currentEmail}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-2">
                Nuevo Correo
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-muted)]">
                  <Mail size={16} />
                </div>
                <input 
                  type="email" 
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full bg-transparent border border-[var(--border-default)] focus:border-indigo-500 rounded-xl pl-10 pr-4 py-3 text-[14px] font-bold text-[var(--text-primary)] outline-none transition-colors"
                  placeholder="nuevo@empresa.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-2">
                Tu Contraseña
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-muted)]">
                  <KeyRound size={16} />
                </div>
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent border border-[var(--border-default)] focus:border-indigo-500 rounded-xl pl-10 pr-4 py-3 text-[14px] font-bold text-[var(--text-primary)] outline-none transition-colors"
                  placeholder="••••••••"
                />
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-end gap-3">
            <button 
              type="button"
              onClick={onClose}
              className="px-6 py-3 rounded-xl font-bold text-[13px] text-[var(--text-secondary)] hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Cancelar
            </button>
            <button 
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-3 rounded-xl font-bold text-[13px] text-white bg-indigo-500 hover:bg-indigo-600 shadow-[0_4px_14px_rgba(99,102,241,0.3)] transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting ? "Verificando..." : "Solicitar Cambio"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
