"use client";

import React, { useState } from "react";
import { Laptop, Smartphone, Globe, ShieldAlert, LogOut } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

interface Session {
  id: string;
  device: string;
  browser: string;
  ip: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
  type: "desktop" | "mobile";
}

const mockSessions: Session[] = [
  {
    id: "sess_1",
    device: "MacBook Pro 16\"",
    browser: "Chrome",
    ip: "190.164.2.1",
    location: "Santiago, Chile",
    lastActive: "Activo ahora",
    isCurrent: true,
    type: "desktop"
  },
  {
    id: "sess_2",
    device: "iPhone 13 Pro",
    browser: "Safari",
    ip: "201.214.12.5",
    location: "Providencia, Chile",
    lastActive: "Hace 2 horas",
    isCurrent: false,
    type: "mobile"
  },
  {
    id: "sess_3",
    device: "Windows PC",
    browser: "Edge",
    ip: "186.10.45.2",
    location: "Antofagasta, Chile",
    lastActive: "Hace 3 días",
    isCurrent: false,
    type: "desktop"
  }
];

export function ActiveSessionsPanel() {
  const [sessions, setSessions] = useState<Session[]>(mockSessions);
  const [isRevokingAll, setIsRevokingAll] = useState(false);

  const revokeSession = (id: string) => {
    setSessions(prev => prev.filter(s => s.id !== id));
    toast.success("Sesión revocada correctamente.");
  };

  const revokeAllOthers = () => {
    setIsRevokingAll(true);
    setTimeout(() => {
      setSessions(prev => prev.filter(s => s.isCurrent));
      setIsRevokingAll(false);
      toast.success("Se han cerrado todas las demás sesiones.");
    }, 1500);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] border border-black/[0.03] dark:border-white/[0.02] p-8 h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2 text-[11px] font-black text-rose-500 uppercase tracking-widest">
          <Globe size={16} /> Dispositivos y Sesiones
        </div>
        
        {sessions.length > 1 && (
          <button 
            onClick={revokeAllOthers}
            disabled={isRevokingAll}
            className="text-[10px] font-bold text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 rounded-full transition-colors disabled:opacity-50 flex items-center gap-1"
          >
            {isRevokingAll ? "Revocando..." : "Cerrar todas las demás"}
          </button>
        )}
      </div>

      <div className="flex flex-col gap-4 flex-1">
        <AnimatePresence>
          {sessions.map((session) => (
            <motion.div 
              key={session.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0, scale: 0.95 }}
              className="flex items-center justify-between p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl border border-[var(--border-subtle)]"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500 shrink-0 mt-0.5">
                  {session.type === "mobile" ? <Smartphone size={20} /> : <Laptop size={20} />}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[14px] font-bold text-[var(--text-primary)]">
                      {session.device} &middot; {session.browser}
                    </span>
                    {session.isCurrent && (
                      <span className="text-[9px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        Esta Sesión
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    {session.ip} &middot; {session.location}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5">
                    Actividad: {session.lastActive}
                  </div>
                </div>
              </div>

              {!session.isCurrent && (
                <button 
                  onClick={() => revokeSession(session.id)}
                  className="flex items-center gap-1.5 text-[11px] font-bold text-rose-500 hover:text-white border border-rose-500/20 hover:bg-rose-500 px-3 py-1.5 rounded-full transition-colors"
                >
                  <LogOut size={12} /> Revocar
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      
      <div className="mt-6 flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
        <ShieldAlert size={16} className="text-amber-500 shrink-0 mt-0.5" />
        <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
          Si no reconoces alguno de estos dispositivos, revoca la sesión inmediatamente y procede a cambiar tu contraseña para mantener tu cuenta segura.
        </p>
      </div>
    </div>
  );
}
