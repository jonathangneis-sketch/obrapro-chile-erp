"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { 
  Loader2, User as UserIcon, Send, RefreshCw, Info, 
  LogOut, ChevronRight, Copy, Wallet, Calendar, 
  Building2, ShieldAlert, ShieldCheck, HeartHandshake, FileText
} from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { toast } from "sonner";
import { motion } from "framer-motion";

export default function MasPage() {
  const { user, cargando: cargandoSesion, salir, authFetch } = usePortalSession();
  const router = useRouter();

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  if (cargandoSesion) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[100dvh] bg-[var(--pt-text)]">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  // El redirect vive en un efecto (ver arriba), no en el render: llamar a
  // `router.replace` durante el render actualiza otro componente mientras
  // este se está renderizando, y React lo reporta como error en consola.
  if (!user) return null;

  /* Acá vivía `handleSincronizar`, detrás de un ítem del menú rotulado
     "Sincronizar Offline · Enviar marcajes pendientes".
     Leía la cola `localStorage["asistencia_offline_queue"]`, que NINGÚN código
     del proyecto escribe jamás: `/portal/asistencia` no tiene cola offline ni
     detección de conexión. La cola siempre estaba vacía, así que el botón
     siempre respondía "No hay datos pendientes por sincronizar" — la carcasa de
     una función que no existe.

     Vale la pena implementarlo de verdad: el backend YA lo soporta
     (`api/portal/asistencia/route.ts` acepta `timestampOffline` con ventana de
     24 h). Falta el productor en la pantalla de asistencia. Cuando exista,
     este ítem vuelve — con contador de pendientes, y distinguiendo un rechazo
     400 por reglas de negocio (sin GPS, fuera de geocerca) de un fallo de red,
     porque el código anterior devolvía ambos a la cola diciendo "revisa tu
     conexión" y la cola nunca se vaciaba. */

  const handleCopyId = () => {
    navigator.clipboard.writeText(user.uid);
    toast.success("ID de usuario copiado.");
  };

  const menuSections = [
    {
      title: "RECURSOS HUMANOS",
      items: [
        { href: "/portal/perfil", icon: UserIcon, label: "MI PERFIL", color: "text-[var(--pt-text)]", bg: "bg-[var(--pt-bg)]" },
        { href: "/portal/remuneraciones", icon: Wallet, label: "REMUNERACIONES", color: "text-[var(--pt-text)]", bg: "bg-[var(--pt-bg)]" },
        { href: "/portal/solicitudes", icon: Calendar, label: "SOLICITUDES Y VACACIONES", color: "text-[var(--pt-text)]", bg: "bg-[var(--pt-bg)]" },
      ]
    },
    {
      title: "INSTITUCIONAL",
      items: [
        { href: "/portal/empresa", icon: Building2, label: "MI EMPRESA", color: "text-[var(--pt-text)]", bg: "bg-[var(--pt-bg)]" },
        { href: "/portal/ley-karin", icon: ShieldAlert, label: "LEY KARÍN", color: "text-[var(--pt-text)]", bg: "bg-[var(--pt-bg)]" },
        { href: "/portal/mis-datos", icon: ShieldCheck, label: "MIS DATOS PERSONALES", color: "text-[var(--pt-text)]", bg: "bg-[var(--pt-bg)]" },
      ]
    }
  ];

  return (
    <div className="flex-1 flex flex-col min-h-[100dvh]">
      
      {/* Header Premium */}
      <div className="pt-card pt-12 pb-8 px-6 flex flex-col items-center text-[var(--pt-text)] relative border-b border-[var(--pt-border)]">
        <h1 className="text-[20px] font-black tracking-widest mb-2 font-sora uppercase">MENÚ EXTENDIDO</h1>
      </div>

      <div className="flex-1 px-4 sm:px-6 py-6 space-y-8 max-w-3xl mx-auto w-full">
        
        {/* User Card */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          className="pt-card border border-[var(--pt-border)] p-6 flex items-center justify-between relative"
        >
          <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[var(--pt-accent)]" />
          <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-[var(--pt-accent)]" />
          
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-14 h-14 bg-[var(--pt-accent)] flex items-center justify-center shrink-0 border border-[var(--pt-accent-ring)]">
              <UserIcon size={24} className="text-[#000]" strokeWidth={1.5} />
            </div>
            <div>
              <div className="font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] text-[16px] leading-tight">
                {user.displayName || "TRABAJADOR"}
              </div>
              <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)] mt-1 flex items-center gap-2 pt-num">
                ID: {user.uid.slice(0, 8)}...
                <button onClick={handleCopyId} className="text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] p-1 border border-transparent hover:border-[var(--pt-border)] bg-[var(--pt-bg)] transition-colors">
                  <Copy size={12} />
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Modules Grid */}
        <div className="space-y-6">
          {menuSections.map((section, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * (idx + 1) }}
              className="space-y-3"
            >
              <h3 className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] px-4">
                {section.title}
              </h3>
              <div className="pt-card border border-[var(--pt-border)] flex flex-col">
                {section.items.map((item, itemIdx) => (
                  <Link
                    key={itemIdx}
                    href={item.href}
                    className="flex items-center justify-between p-4 hover:bg-[var(--pt-bg)] transition-colors border-b border-[var(--pt-border)] last:border-0"
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 border border-[var(--pt-border)] flex items-center justify-center ${item.bg} ${item.color}`}>
                        <item.icon size={18} strokeWidth={1.5} />
                      </div>
                      <span className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">{item.label}</span>
                    </div>
                    <ChevronRight size={16} className="text-[var(--pt-text-muted)]" />
                  </Link>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Acciones y Sistema */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="space-y-3"
        >
          <h3 className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] px-4">
            SISTEMA
          </h3>
          <div className="pt-card border border-[var(--pt-border)] flex flex-col mb-10">
            <button
              onClick={() => toast.info("ObraPro Chile v1.0.0")}
              className="w-full flex items-center justify-between p-4 hover:bg-[var(--pt-bg)] transition-colors border-b border-[var(--pt-border)]"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-[var(--pt-bg)] text-[var(--pt-text)] border border-[var(--pt-border)] flex items-center justify-center">
                  <Info size={18} strokeWidth={1.5} />
                </div>
                <span className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">ACERCA DE LA APP</span>
              </div>
              <ChevronRight size={16} className="text-[var(--pt-text-muted)]" />
            </button>
            
            <button
              onClick={() => { salir(); router.push("/portal/login"); }}
              className="w-full flex items-center justify-between p-4 hover:bg-[var(--pt-danger-soft)] transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-[var(--pt-danger-soft)] text-[var(--pt-danger)] border border-[var(--pt-danger-border)] flex items-center justify-center">
                  <LogOut size={18} strokeWidth={1.5} />
                </div>
                <span className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-danger)]">CERRAR SESIÓN</span>
              </div>
              <ChevronRight size={16} className="text-[var(--pt-danger-border)]" />
            </button>
          </div>
        </motion.div>

      </div>
    </div>
  );
}
