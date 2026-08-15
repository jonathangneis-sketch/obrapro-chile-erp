"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, User } from "lucide-react";
import { motion } from "framer-motion";

export default function PortalLogin() {
  const [rut, setRut] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simular API request
    setTimeout(() => {
      // Login hardcodeado para la demo: almacena el RUT en localStorage
      // En prod, esto llamará a Firebase Auth o nuestra API
      localStorage.setItem("portal_rut", rut);
      router.push("/portal");
    }, 800);
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[var(--bg-base)]">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm bg-[var(--bg-surface)] p-8 rounded-3xl border border-[var(--border-subtle)] shadow-xl"
      >
        <div className="text-center mb-8">
          <h2 className="text-2xl font-black font-sora text-[var(--text-primary)]">Iniciar Sesión</h2>
          <p className="text-[14px] text-[var(--text-secondary)] mt-2">Ingresa con tu RUT y contraseña para ver tus documentos.</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-[12px] font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wide">
              RUT Trabajador
            </label>
            <div className="relative">
              <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                required
                value={rut}
                onChange={(e) => setRut(e.target.value)}
                placeholder="12.345.678-9"
                className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-11 pr-4 py-3.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all text-[var(--text-primary)]"
              />
            </div>
          </div>
          
          <div>
            <label className="block text-[12px] font-bold text-[var(--text-primary)] mb-2 uppercase tracking-wide">
              Contraseña
            </label>
            <div className="relative">
              <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-11 pr-4 py-3.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all text-[var(--text-primary)]"
              />
            </div>
            <div className="flex justify-end mt-2">
              <a href="#" className="text-[12px] font-bold text-[var(--primary)] hover:underline">¿Olvidaste tu contraseña?</a>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !rut || !password}
            className="w-full bg-[var(--primary)] hover:bg-blue-600 text-white rounded-xl py-3.5 text-[14px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all disabled:opacity-50 mt-4 flex justify-center items-center h-[52px]"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              "Ingresar al Portal"
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
