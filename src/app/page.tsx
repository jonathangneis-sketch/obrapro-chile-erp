"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Cpu, 
  Terminal, 
  ShieldCheck, 
  Building2, 
  ChevronRight, 
  LogIn, 
  UserPlus, 
  Network, 
  Shield, 
  Activity, 
  Zap,
  Lock,
  Globe,
  Database,
  ShieldAlert,
  Mail,
  Fingerprint,
  User
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { TechnicalGlass, StatusBadge } from "@/components/kernel/BaseElements";

export default function Home() {
  const { user, loading, signInWithGoogle, signInAsGuest, error: authError, clearError } = useAuth();
  const router = useRouter();
  const [formLoading, setFormLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError = localError ?? authError;

  useEffect(() => {
    if (user) {
      router.push("/dashboard");
    }
  }, [user, router]);

  // Show loading splash while auth state resolves
  if (loading) {
    return (
      <div className="fixed inset-0 z-[100] bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-6">
          <div className="w-16 h-16 bg-red-600 rounded-2xl flex items-center justify-center shadow-lg animate-pulse">
            <ShieldCheck className="text-white" size={32} />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-red-600 animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="w-2 h-2 rounded-full bg-slate-300 animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="w-2 h-2 rounded-full bg-slate-200 animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.5em]">Verificando Sesión...</p>
        </div>
      </div>
    );
  }

  if (user) return null;

  const handleGuestLogin = async () => {
    setLocalError(null);
    clearError();
    setFormLoading(true);
    try {
      await signInAsGuest();
    } catch {
      setLocalError("No se pudo iniciar sesión como invitado. Intenta nuevamente.");
      setFormLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLocalError(null);
    clearError();
    setFormLoading(true);
    try {
      await signInWithGoogle();
    } catch {
      setLocalError("No se pudo iniciar sesión con Google. Verifica tu conexión e intenta nuevamente.");
      setFormLoading(false);
    }
  };


  return (
    <div className="fixed inset-0 z-[100] bg-slate-50 flex items-center justify-center p-6 overflow-auto selection:bg-engineering-red selection:text-white font-sans">
      
      {/* HUD Background Telemetry */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(0,50,120,0.02)_0%,_transparent_70%)]" />
        
        {/* Dynamic Grid */}
        <div className="absolute inset-0 opacity-[0.4]" 
             style={{ backgroundImage: "radial-gradient(circle, #e2e8f0 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
        
        {/* Perimeter Telemetry */}
        <div className="absolute top-12 left-12 space-y-1">
           <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.5em]">Protocolo Auth: ACTIVO</p>
           <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-engineering-red/20 animate-pulse" />
              <div className="w-32 h-[1px] bg-slate-200" />
           </div>
        </div>

        <div className="absolute bottom-12 right-12 text-right space-y-1">
           <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.5em]">Ecosistema ObraPro</p>
           <div className="flex items-center justify-end gap-3">
              <div className="w-32 h-[1px] bg-slate-200" />
              <div className="w-2 h-2 rounded-full bg-engineering-navy/20 animate-pulse" />
           </div>
        </div>

        {/* Floating Technical Elements */}
        <motion.div 
          animate={{ y: [0, -20, 0], opacity: [0.05, 0.1, 0.05] }} 
          transition={{ duration: 10, repeat: Infinity }}
          className="absolute top-1/4 right-1/4 text-engineering-navy/5"
        >
          <Building2 size={120} strokeWidth={0.5} />
        </motion.div>

        <motion.div 
          animate={{ x: [0, 20, 0], opacity: [0.03, 0.08, 0.03] }} 
          transition={{ duration: 15, repeat: Infinity }}
          className="absolute bottom-1/4 left-1/4 text-engineering-red/5"
        >
          <ShieldCheck size={180} strokeWidth={0.2} />
        </motion.div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: "circOut" }}
        className="w-full max-w-xl relative z-10"
      >
        <TechnicalGlass className="p-12 md:p-16 bg-white border-slate-100 shadow-premium relative overflow-hidden">
          
          <div className="flex flex-col items-center text-center mb-16">
            <div className="relative group mb-8">
               <div className="w-24 h-24 bg-slate-50 border border-slate-100 rounded-[2.5rem] flex items-center justify-center shadow-sm group-hover:scale-105 transition-all duration-700 overflow-hidden">
                  <ShieldCheck className="text-engineering-red" size={48} />
               </div>
               <div className="absolute -inset-2 border border-slate-100 rounded-[3rem] animate-pulse opacity-50" />
            </div>

            <h1 className="font-black text-4xl tracking-tighter uppercase italic leading-none flex items-center justify-center gap-2">
              <span className="text-engineering-navy">OBRA</span>
              <span className="text-orange-500">PRO</span>
            </h1>
            <div className="mt-4 flex items-center justify-center gap-3">
               <div className="w-2 h-2 rounded-full bg-engineering-red" />
               <p className="font-black text-[10px] text-slate-400 uppercase tracking-[0.6em]">ObraPro Chile</p>
            </div>
            <p className="mt-6 text-[10px] text-slate-300 font-semibold tracking-widest uppercase">
              Plataforma de Gestión de Proyectos de Construcción
            </p>
          </div>

          <div className="flex flex-col gap-6">
            {/* Mensaje de error visible al usuario */}
            <AnimatePresence>
              {displayError && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-2xl"
                >
                  <ShieldAlert size={14} className="text-red-500 shrink-0" />
                  <p className="text-[10px] font-semibold text-red-600 leading-snug flex-1">{displayError}</p>
                  <button
                    onClick={() => { setLocalError(null); clearError(); }}
                    className="text-red-400 hover:text-red-600 transition-colors shrink-0"
                    aria-label="Cerrar error"
                  >
                    ✕
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button 
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGoogleLogin}
              disabled={formLoading}
              className="w-full bg-engineering-navy text-white font-black py-6 rounded-[2rem] flex items-center justify-center gap-4 shadow-lg hover:bg-engineering-red transition-all text-[11px] uppercase tracking-[0.4em] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {formLoading ? (
                <Activity className="animate-spin" size={20} />
              ) : (
                <>
                  <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5 brightness-0 invert" alt="Google" />
                  Ingresar con Google
                </>
              )}
            </motion.button>

            <div className="relative flex items-center">
              <div className="flex-grow border-t border-slate-100" />
              <span className="flex-shrink-0 mx-6 text-slate-300 text-[9px] font-black uppercase tracking-[0.5em]">o</span>
              <div className="flex-grow border-t border-slate-100" />
            </div>

            <motion.button 
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGuestLogin}
              disabled={formLoading}
              className="w-full bg-white border border-slate-100 text-slate-400 font-black py-5 rounded-[1.8rem] flex items-center justify-center gap-4 hover:text-engineering-navy transition-all text-[9px] uppercase tracking-widest shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Fingerprint size={20} className="text-slate-300" />
              Acceso como Invitado
            </motion.button>
          </div>

        </TechnicalGlass>

        {/* Footer Authority Info */}
        <div className="mt-12 flex flex-col items-center gap-4 opacity-40">
           <div className="flex items-center gap-8 text-slate-300">
              <div className="flex items-center gap-2">
                 <ShieldCheck size={12} />
                 <span className="text-[8px] font-black uppercase tracking-[0.3em]">PLATAFORMA SEGURA</span>
              </div>
              <div className="w-1 h-1 rounded-full bg-slate-200" />
              <div className="flex items-center gap-2">
                 <Building2 size={12} />
                 <span className="text-[8px] font-black uppercase tracking-[0.3em]">OBRAPRO CHILE</span>
              </div>
           </div>
           <p className="text-[9px] font-black text-slate-300 uppercase tracking-[1em]">© 2025 ObraPro SpA</p>
        </div>
      </motion.div>
    </div>
  );
}
