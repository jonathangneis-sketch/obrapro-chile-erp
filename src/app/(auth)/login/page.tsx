"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { auth } from "@/lib/firebase";
import { orgPersonalId } from "@/types/organizacion";
import { AuthRepository } from "@/lib/repositories/AuthRepository";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Zap,
  Building,
  User as UserIcon
} from "lucide-react";
import { validarRUT } from "@/lib/security/rut";

// ── Rate Limiting Local ─────────────────────────────────────────────────
const LOGIN_LOCKOUT_KEY = "obrapro_login_attempts";
const MAX_INTENTOS = 5;
const LOCKOUT_MS = 60_000; 

function leerEstadoIntentos(): { intentos: number; bloqueadoHasta: number } {
  if (typeof window === "undefined") return { intentos: 0, bloqueadoHasta: 0 };
  try {
    const raw = window.localStorage.getItem(LOGIN_LOCKOUT_KEY);
    if (!raw) return { intentos: 0, bloqueadoHasta: 0 };
    const parsed = JSON.parse(raw);
    return {
      intentos: Number(parsed.intentos) || 0,
      bloqueadoHasta: Number(parsed.bloqueadoHasta) || 0,
    };
  } catch {
    return { intentos: 0, bloqueadoHasta: 0 };
  }
}

function guardarEstadoIntentos(estado: { intentos: number; bloqueadoHasta: number }) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOGIN_LOCKOUT_KEY, JSON.stringify(estado));
}

const PASSWORD_MIN_LENGTH = 8;
function passwordEsSegura(pass: string): boolean {
  return (
    pass.length >= PASSWORD_MIN_LENGTH &&
    /[A-Z]/.test(pass) &&
    /[0-9]/.test(pass)
  );
}

export default function LoginPage() {
  const router = useRouter();
  const {
    user,
    sesion,
    loading: authLoading,
    signInWithEmail,
    signInWithGoogle,
    signInAsGuest,
    signUpWithEmail,
    resetPassword,
  } = useAuth();
  
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [tipoCuenta, setTipoCuenta] = useState<"empresa" | "personal">("empresa");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  
  const [empresa, setEmpresa] = useState("");
  const [rut, setRut] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = useState("");
  
  const [segundosBloqueo, setSegundosBloqueo] = useState(0);

  useEffect(() => {
    if (loading || authLoading) return;
    if (user && sesion?.organizationId) {
      router.replace("/dashboard");
    } else if (user && !sesion?.organizationId) {
      router.replace("/onboarding");
    }
  }, [user, sesion, loading, authLoading, router]);

  useEffect(() => {
    const { intentos, bloqueadoHasta } = leerEstadoIntentos();
    if (bloqueadoHasta > Date.now()) {
      const rest = Math.ceil((bloqueadoHasta - Date.now()) / 1000);
      setSegundosBloqueo(rest);
    } else if (intentos >= MAX_INTENTOS) {
      guardarEstadoIntentos({ intentos: 0, bloqueadoHasta: 0 });
    }
  }, []);

  useEffect(() => {
    if (segundosBloqueo <= 0) return;
    const timer = setInterval(() => {
      setSegundosBloqueo((prev) => {
        if (prev <= 1) {
          guardarEstadoIntentos({ intentos: 0, bloqueadoHasta: 0 });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [segundosBloqueo]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) { toast.error("Por favor completa todos los campos"); return; }
    if (segundosBloqueo > 0) { toast.error(`Espera ${segundosBloqueo}s antes de intentar.`); return; }
    
    try {
      setLoading(true);
      await signInWithEmail(email, password);
      guardarEstadoIntentos({ intentos: 0, bloqueadoHasta: 0 });
      toast.success("¡Bienvenido de vuelta!");
      window.location.href = "/dashboard";
    } catch (err: unknown) {
      const { intentos } = leerEstadoIntentos();
      const nuevosIntentos = intentos + 1;
      if (nuevosIntentos >= MAX_INTENTOS) {
        const bloqueadoHasta = Date.now() + LOCKOUT_MS;
        guardarEstadoIntentos({ intentos: nuevosIntentos, bloqueadoHasta });
        setSegundosBloqueo(Math.ceil(LOCKOUT_MS / 1000));
        toast.error(`Demasiados intentos. Espera ${Math.ceil(LOCKOUT_MS / 1000)}s.`);
      } else {
        guardarEstadoIntentos({ intentos: nuevosIntentos, bloqueadoHasta: 0 });
        toast.error((err instanceof Error ? err.message : null) || "Correo o contraseña incorrectos.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regEmail || !regPassword) { toast.error("Completa correo y contraseña"); return; }
    if (tipoCuenta === "empresa" && (!empresa || !rut)) { toast.error("Faltan datos de empresa"); return; }
    if (tipoCuenta === "empresa" && !validarRUT(rut)) { toast.error("RUT inválido"); return; }
    if (regPassword !== regPasswordConfirm) { toast.error("Contraseñas no coinciden"); return; }
    if (!passwordEsSegura(regPassword)) { toast.error(`Mínimo ${PASSWORD_MIN_LENGTH} caracteres, 1 mayúscula y 1 número.`); return; }
    
    try {
      setLoading(true);
      await signUpWithEmail(regEmail, regPassword, "Admin");
      const currentUser = auth.currentUser;
      if (currentUser) {
        const orgId = orgPersonalId(currentUser.uid);
        await AuthRepository.createUserAndOrganization(currentUser.uid, regEmail, orgId, tipoCuenta, empresa, rut);
        const idToken = await currentUser.getIdToken();
        const claimRes = await fetch("/api/auth/claims", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken, organizationId: orgId }),
        });
        if (!claimRes.ok) throw new Error("Error activando organización.");
        await currentUser.getIdToken(true);
        toast.success("Cuenta creada con éxito");
        window.location.href = "/dashboard";
      }
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : null) || "Error al registrar.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!email) { toast.error("Ingresa tu correo para recuperar la contraseña"); return; }
    try {
      setLoading(true);
      await resetPassword(email);
      toast.success("Correo de recuperación enviado");
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : null) || "Error al recuperar");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      await signInWithGoogle();
    } catch (err: unknown) {
      toast.error("Error conectando con Google.");
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    try {
      setLoading(true);
      await signInAsGuest();
    } catch (err: unknown) {
      toast.error("Error al iniciar modo demo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-[#030303] text-zinc-100 selection:bg-[#FF6B2B]/30 font-sans">
      <Toaster theme="dark" richColors position="top-center" />
      
      {/* ── Left Panel (Brand / Asset) ── */}
      <div className="hidden lg:flex lg:w-1/2 relative border-r border-zinc-800/50 flex-col justify-between p-12 overflow-hidden">
        {/* Background Image with elegant overlay */}
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-40 grayscale"
          style={{ backgroundImage: "url('/assets/landing/hero-concrete-bg.jpg')" }}
        />
        {/* Gradient fade to black at the right edge */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#030303]/30 to-[#030303]" />
        
        {/* Top: Back Link */}
        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-medium text-zinc-500 hover:text-zinc-300 transition-colors">
            <ArrowLeft size={14} />
            Volver al inicio
          </Link>
        </div>

        {/* Bottom: Brand Identity */}
        <div className="relative z-10 mb-8">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 bg-[#FF6B2B] rounded flex items-center justify-center shadow-[0_0_24px_rgba(255,107,43,0.3)]">
              <span className="font-bold text-[#030303] text-sm tracking-tight">OP</span>
            </div>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-zinc-100">ObraPro Chile</h2>
              <p className="text-[11px] font-medium tracking-[0.2em] text-zinc-500 uppercase mt-0.5">ERP Construcción</p>
            </div>
          </div>
          
          <p className="text-zinc-400 text-sm max-w-sm leading-relaxed">
            Sistema operativo de gestión integral para constructoras chilenas.
          </p>
        </div>
      </div>

      {/* ── Right Panel (Form) ── */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 relative bg-gradient-to-br from-[#111111] via-[#050505] to-[#010101]">

        {/* Mobile Header */}
        <div className="lg:hidden absolute top-6 left-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-[#FF6B2B] rounded flex items-center justify-center">
            <span className="font-bold text-[#030303] text-xs">OP</span>
          </div>
          <span className="font-semibold tracking-tight">ObraPro</span>
        </div>

        <div className="w-full max-w-[360px]">
          
          {/* Header */}
          <div className="mb-8 text-center lg:text-left">
            <h1 className="text-2xl font-semibold tracking-tight text-white mb-2">
              {activeTab === "login" ? "Ingresar a tu cuenta" : "Crear una cuenta"}
            </h1>
            <p className="text-sm text-zinc-500">
              {activeTab === "login" ? "Ingresa tus credenciales para continuar." : "Comienza a gestionar tus obras hoy."}
            </p>
          </div>

          {/* Custom Tabs */}
          <div className="flex p-1 bg-zinc-900/50 rounded-lg mb-8 border border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab("login")}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-all ${
                activeTab === "login" 
                  ? "bg-zinc-800 text-white shadow-sm" 
                  : "text-zinc-400 hover:text-zinc-300"
              }`}
            >
              Ingresar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("register")}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-all ${
                activeTab === "register" 
                  ? "bg-zinc-800 text-white shadow-sm" 
                  : "text-zinc-400 hover:text-zinc-300"
              }`}
            >
              Registrarse
            </button>
          </div>

          {/* Form */}
          <div className="min-h-[320px]">
            {activeTab === "login" && (
              <form onSubmit={handleLogin} className="flex flex-col gap-4 animate-in fade-in duration-300">
                
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-zinc-400">Correo electrónico</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-500">
                      <Mail size={14} />
                    </div>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nombre@empresa.cl"
                      className="w-full h-10 pl-9 pr-3 text-sm bg-zinc-900/50 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#FF6B2B]/50 focus:ring-1 focus:ring-[#FF6B2B]/50 transition-all"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-zinc-400">Contraseña</label>
                    <button type="button" onClick={handleResetPassword} className="text-[11px] text-zinc-500 hover:text-[#FF6B2B] transition-colors">
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-500">
                      <Lock size={14} />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-10 pl-9 pr-10 text-sm bg-zinc-900/50 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#FF6B2B]/50 focus:ring-1 focus:ring-[#FF6B2B]/50 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-500 hover:text-zinc-300 transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                {segundosBloqueo > 0 && (
                  <div className="p-3 bg-red-950/30 border border-red-900/50 rounded-lg">
                    <p className="text-xs text-red-400 text-center">Demasiados intentos. Espera {segundosBloqueo}s.</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || segundosBloqueo > 0}
                  className="w-full h-10 mt-2 bg-zinc-100 hover:bg-white text-zinc-900 font-medium text-sm rounded-lg transition-colors flex items-center justify-center disabled:opacity-50"
                >
                  {loading ? <div className="w-4 h-4 border-2 border-zinc-900/20 border-t-zinc-900 rounded-full animate-spin" /> : "Ingresar"}
                </button>
              </form>
            )}

            {activeTab === "register" && (
              <form onSubmit={handleRegister} className="flex flex-col gap-4 animate-in fade-in duration-300">
                
                {/* Tipo de cuenta toggler visualizado como pills pequeños */}
                <div className="flex gap-2 mb-2">
                  <button type="button" onClick={() => setTipoCuenta("empresa")} className={`flex-1 py-1.5 text-[11px] font-medium rounded-md border flex items-center justify-center gap-1.5 transition-all ${tipoCuenta === "empresa" ? "bg-[#FF6B2B]/10 border-[#FF6B2B]/30 text-[#FF6B2B]" : "bg-transparent border-zinc-800 text-zinc-500 hover:text-zinc-300"}`}>
                    <Building size={12} /> Empresa
                  </button>
                  <button type="button" onClick={() => setTipoCuenta("personal")} className={`flex-1 py-1.5 text-[11px] font-medium rounded-md border flex items-center justify-center gap-1.5 transition-all ${tipoCuenta === "personal" ? "bg-[#FF6B2B]/10 border-[#FF6B2B]/30 text-[#FF6B2B]" : "bg-transparent border-zinc-800 text-zinc-500 hover:text-zinc-300"}`}>
                    <UserIcon size={12} /> Personal
                  </button>
                </div>

                {tipoCuenta === "empresa" && (
                  <div className="flex gap-3">
                    <div className="flex-1 flex flex-col gap-1.5">
                      <label className="text-[11px] font-medium text-zinc-400">Razón Social</label>
                      <input type="text" required value={empresa} onChange={(e) => setEmpresa(e.target.value)} placeholder="Constructora SPA" className="w-full h-9 px-3 text-sm bg-zinc-900/50 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#FF6B2B]/50 transition-all" />
                    </div>
                    <div className="w-1/2 flex flex-col gap-1.5">
                      <label className="text-[11px] font-medium text-zinc-400">RUT</label>
                      <input type="text" required value={rut} onChange={(e) => setRut(e.target.value)} placeholder="76.000.000-K" className="w-full h-9 px-3 text-sm bg-zinc-900/50 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#FF6B2B]/50 transition-all" />
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-medium text-zinc-400">Correo administrador</label>
                  <input type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="admin@empresa.cl" className="w-full h-9 px-3 text-sm bg-zinc-900/50 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#FF6B2B]/50 transition-all" />
                </div>

                <div className="flex gap-3">
                  <div className="flex-1 flex flex-col gap-1.5 relative">
                    <label className="text-[11px] font-medium text-zinc-400">Contraseña</label>
                    <input type={showPassword ? "text" : "password"} required value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="••••••••" className="w-full h-9 pl-3 pr-8 text-sm bg-zinc-900/50 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#FF6B2B]/50 transition-all" />
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5">
                    <label className="text-[11px] font-medium text-zinc-400">Confirmar</label>
                    <input type={showPassword ? "text" : "password"} required value={regPasswordConfirm} onChange={(e) => setRegPasswordConfirm(e.target.value)} placeholder="••••••••" className="w-full h-9 px-3 text-sm bg-zinc-900/50 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-[#FF6B2B]/50 transition-all" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 mt-4 bg-zinc-100 hover:bg-white text-zinc-900 font-medium text-sm rounded-lg transition-colors flex items-center justify-center disabled:opacity-50"
                >
                  {loading ? <div className="w-4 h-4 border-2 border-zinc-900/20 border-t-zinc-900 rounded-full animate-spin" /> : "Crear cuenta"}
                </button>
              </form>
            )}

            {/* Separator & OAuth */}
            <div className="mt-8 mb-6 relative flex items-center justify-center">
              <div className="absolute inset-x-0 h-px bg-zinc-800" />
              <span className="relative bg-[#030303] px-3 text-[11px] text-zinc-500">O ingresa con</span>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full h-10 flex items-center justify-center gap-2 text-sm font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-zinc-300 transition-all disabled:opacity-50"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" xmlns="http://www.w3.org/2000/svg">
                <path fill="#4285F4" d="M23.7449 12.27C23.7449 11.48 23.6749 10.73 23.5549 10H12.2549V14.51H18.7249C18.4349 15.99 17.5849 17.24 16.3249 18.09V21.09H20.1849C22.4449 19.01 23.7449 15.92 23.7449 12.27Z" />
                <path fill="#34A853" d="M12.2549 24C15.4949 24 18.2049 22.92 20.1849 21.09L16.3249 18.09C15.2449 18.81 13.8749 19.25 12.2549 19.25C9.1249 19.25 6.4749 17.14 5.5249 14.29H1.54492V17.38C3.51492 21.3 7.5649 24 12.2549 24Z" />
                <path fill="#FBBC05" d="M5.5249 14.29C5.2749 13.57 5.1449 12.8 5.1449 12C5.1449 11.2 5.2749 10.43 5.5249 9.71V6.62H1.54492C0.72492 8.24 0.254902 10.06 0.254902 12C0.254902 13.94 0.72492 15.76 1.54492 17.38L5.5249 14.29Z" />
                <path fill="#EA4335" d="M12.2549 4.75C14.0249 4.75 15.6049 5.36 16.8549 6.55L20.2749 3.13C18.2049 1.19 15.4949 0 12.2549 0C7.5649 0 3.51492 2.7 1.54492 6.62L5.5249 9.71C6.4749 6.86 9.1249 4.75 12.2549 4.75Z" />
              </svg>
              Continuar con Google
            </button>
          </div>

          {/* Footer Actions */}
          <div className="mt-8 pt-6 border-t border-zinc-900 flex flex-col items-center gap-4">
            <button 
              type="button" 
              onClick={handleGuestLogin} 
              className="group flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              <Zap size={12} className="group-hover:text-[#FF6B2B] transition-colors" />
              Ingresar al entorno de demostración
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
