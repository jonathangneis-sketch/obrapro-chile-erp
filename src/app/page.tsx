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
  const { user, signInWithGoogle, signInAsGuest, loginLocalUser, registerLocalUser } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  // Form State
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) {
      router.push("/dashboard");
    }
  }, [user, router]);

  if (user) return null;

  const handleGuestLogin = () => {
    setLoading(true);
    setTimeout(() => signInAsGuest(), 1000);
  };

  const handleGoogleLogin = () => {
    setLoading(true);
    signInWithGoogle().catch(() => setLoading(false));
  };

  const handleLocalAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegistering) {
        await registerLocalUser(email, pass, name || "Usuario Invitado");
      } else {
        await loginLocalUser(email, pass);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de autenticación");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-50 flex items-center justify-center p-6 overflow-hidden selection:bg-engineering-red selection:text-white font-sans">
      
      {/* HUD Background Telemetry */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(0,50,120,0.02)_0%,_transparent_70%)]" />
        
        {/* Dynamic Grid */}
        <div className="absolute inset-0 opacity-[0.4]" 
             style={{ backgroundImage: "radial-gradient(circle, #e2e8f0 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
        
        {/* Perimeter Telemetry */}
        <div className="absolute top-12 left-12 space-y-1">
           <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.5em]">Protocolo Auth: V6.0_INSTITUCIONAL</p>
           <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-engineering-red/20 animate-pulse" />
              <div className="w-32 h-[1px] bg-slate-200" />
           </div>
        </div>

        <div className="absolute bottom-12 right-12 text-right space-y-1">
           <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.5em]">Ecosistema Académico INACAP</p>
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

            <h1 className="font-black text-4xl tracking-tighter text-engineering-navy uppercase italic leading-none">ESTUDIOS MVP</h1>
            <div className="mt-4 flex items-center gap-3">
               <div className="w-2 h-2 rounded-full bg-engineering-red" />
               <p className="font-black text-[10px] text-slate-400 uppercase tracking-[0.6em]">Terminal de Acceso Institucional</p>
            </div>
          </div>

          <form onSubmit={handleLocalAuth} className="space-y-8">
            <AnimatePresence mode="wait">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-red-50 border border-red-100 text-red-500 p-5 rounded-2xl text-[10px] font-black uppercase tracking-widest text-center flex items-center justify-center gap-3 shadow-inner"
                >
                  <ShieldAlert size={14} />
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="space-y-6">
              {isRegistering && (
                <div className="relative">
                  <User className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
                  <input 
                    type="text" 
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="NOMBRE COMPLETO"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-16 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest"
                  />
                </div>
              )}
              
              <div className="relative">
                <Mail className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="CORREO@INACAPMAIL.CL"
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-16 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest"
                />
              </div>

              <div className="relative">
                <Lock className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
                <input 
                  type="password" 
                  required
                  value={pass}
                  onChange={e => setPass(e.target.value)}
                  placeholder="CLAVE DE ACCESO"
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-16 py-6 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-inner uppercase tracking-widest"
                />
              </div>
            </div>

            <motion.button 
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full bg-engineering-navy text-white font-black py-6 rounded-[2rem] mt-4 flex items-center justify-center gap-4 shadow-lg hover:bg-engineering-red transition-all text-[11px] uppercase tracking-[0.4em] disabled:opacity-50"
            >
              {loading ? (
                <Activity className="animate-spin" size={20} />
              ) : (
                <>
                  {isRegistering ? <UserPlus size={20} /> : <LogIn size={20} />}
                  {isRegistering ? "Registrar Cuenta" : "Inicializar Sesión"}
                </>
              )}
            </motion.button>
          </form>

          <div className="mt-8 text-center">
            <button 
              type="button"
              onClick={() => { setIsRegistering(!isRegistering); setError(""); }}
              className="text-[9px] font-black text-slate-400 hover:text-engineering-navy transition-all uppercase tracking-[0.4em]"
            >
              {isRegistering ? "¿Ya tienes cuenta? Ingresa aquí" : "¿No tienes cuenta? Regístrate ahora"}
            </button>
          </div>

          <div className="relative flex items-center py-10">
            <div className="flex-grow border-t border-slate-50"></div>
            <span className="flex-shrink-0 mx-6 text-slate-300 text-[9px] font-black uppercase tracking-[0.5em]">Otras opciones</span>
            <div className="flex-grow border-t border-slate-50"></div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <motion.button 
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGoogleLogin}
              className="w-full bg-white border border-slate-100 text-slate-400 font-black py-5 rounded-[1.8rem] flex items-center justify-center gap-4 hover:text-engineering-navy transition-all text-[9px] uppercase tracking-widest shadow-sm"
            >
              <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5 opacity-40 group-hover:opacity-100 transition-opacity" alt="Google" />
              INACAP Mail
            </motion.button>
            
            <motion.button 
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGuestLogin}
              className="w-full bg-white border border-slate-100 text-slate-400 font-black py-5 rounded-[1.8rem] flex items-center justify-center gap-4 hover:text-engineering-navy transition-all text-[9px] uppercase tracking-widest shadow-sm"
            >
              <Fingerprint size={20} className="text-slate-100 group-hover:text-engineering-red" />
              Acceso Invitado
            </motion.button>
          </div>

        </TechnicalGlass>

        {/* Footer Authority Info */}
        <div className="mt-12 flex flex-col items-center gap-4 opacity-40">
           <div className="flex items-center gap-8 text-slate-300">
              <div className="flex items-center gap-2">
                 <ShieldCheck size={12} />
                 <span className="text-[8px] font-black uppercase tracking-[0.3em]">CUMPLIMIENTO INSTITUCIONAL</span>
              </div>
              <div className="w-1 h-1 rounded-full bg-slate-200" />
              <div className="flex items-center gap-2">
                 <Building2 size={12} />
                 <span className="text-[8px] font-black uppercase tracking-[0.3em]">ESTÁNDAR INACAP V6.0</span>
              </div>
           </div>
           <p className="text-[9px] font-black text-slate-300 uppercase tracking-[1em]">PLATAFORMA ESTUDIOS MVP</p>
        </div>
      </motion.div>
    </div>
  );
}
