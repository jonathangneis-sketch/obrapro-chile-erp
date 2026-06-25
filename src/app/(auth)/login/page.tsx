"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { auth, db } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import { orgPersonalId } from "@/types/organizacion";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User as UserIcon,
  Shield,
  Building2,
  ArrowLeft
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { user, sesion, loading: authLoading, signInWithEmail, signInWithGoogle, signInAsGuest, signUpWithEmail } = useAuth();

  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fade] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [empresa, setEmpresa] = useState("");
  const [rut, setRut] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [aceptaTerminos, setAceptaTerminos] = useState(false);

  useEffect(() => {
    if (loading || authLoading) return;
    if (user && sesion?.organizationId) {
      router.replace("/dashboard");
    } else if (user && !sesion?.organizationId) {
      router.replace("/onboarding");
    }
  }, [user, sesion, router, loading, authLoading]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Por favor completa todos los campos");
      return;
    }
    try {
      setLoading(true);
      await signInWithEmail(email, password);
      toast.success("Inicio de sesión exitoso");
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : null) || "Credenciales inválidas o cuenta no existe.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empresa || !rut || !regEmail || !regPassword) {
      toast.error("Por favor completa todos los campos");
      return;
    }
    if (!aceptaTerminos) {
      toast.error("Debes aceptar los Términos de Servicio y Política de Privacidad");
      return;
    }
    try {
      setLoading(true);
      await signUpWithEmail(regEmail, regPassword, "Admin");
      const currentUser = auth.currentUser;
      if (currentUser) {
        const orgId = orgPersonalId(currentUser.uid);
        await setDoc(doc(db, "organizaciones", orgId), {
          id: orgId,
          nombre: empresa,
          rut: rut,
          members: { [currentUser.uid]: "owner" },
          creadoPor: currentUser.uid,
          creadoEn: new Date().toISOString(),
        });
        await setDoc(doc(db, "users", currentUser.uid), {
          email: regEmail,
          organizationId: orgId,
          role: "SUPER_ADMIN",
          creadoEn: new Date().toISOString(),
        }, { merge: true });

        const idToken = await currentUser.getIdToken();
        const claimRes = await fetch("/api/auth/claims", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken, organizationId: orgId }),
        });
        if (!claimRes.ok) {
          throw new Error("No se pudo activar la organización. Reintenta.");
        }
        await currentUser.getIdToken(true); 

        toast.success("Cuenta de empresa creada con éxito");
        window.location.href = "/dashboard";
      }
    } catch (err: unknown) {
      console.error("[Login] Error en registro:", err);
      toast.error((err instanceof Error ? err.message : null) || "Error al registrar la cuenta.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      await signInWithGoogle();
      toast.success("Conectado con Google");
    } catch (err: unknown) {
      console.error(err);
      toast.error("Error al conectar con Google. Si usas Brave o Adblock, desactívalo o usa correo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center overflow-hidden bg-[#FAFAFA] dark:bg-black selection:bg-[#FF6B00] selection:text-white font-inter transition-colors duration-500">
      <Toaster theme="system" richColors position="top-center" />
      
      {/* Background Effects (Match Landing Page) */}
      <div className="fixed inset-0 z-0 opacity-[0.08] dark:opacity-30 mix-blend-multiply dark:mix-blend-screen pointer-events-none" 
           style={{ background: 'radial-gradient(circle at 50% -20%, rgba(255,107,0,0.25), transparent 60%), radial-gradient(circle at 80% 80%, rgba(139,92,246,0.15), transparent 50%)' }} />
      <div className="fixed inset-0 z-0 opacity-[0.02] dark:opacity-[0.04] pointer-events-none" 
           style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.8%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }} />

      {/* Background Marca de Agua Gigante (Alta Gama) */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[55%] pointer-events-none select-none z-0 flex flex-col items-center justify-center w-full overflow-hidden">
        <div className="font-sora font-black text-[20vw] tracking-tighter text-black/[0.03] dark:text-white/[0.02] leading-none whitespace-nowrap">
          OBRAPRO
        </div>
        <div className="font-sora font-bold text-[3vw] tracking-[0.5em] uppercase text-black/[0.02] dark:text-white/[0.01] mt-4">
          Sistema Operativo
        </div>
      </div>

      {/* Botón Volver */}
      <Link 
        href="/" 
        className="absolute top-6 left-6 sm:top-8 sm:left-8 z-50 flex items-center gap-3 text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition-all text-[13px] font-bold tracking-wide px-5 py-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 border border-transparent"
      >
        <ArrowLeft size={18} strokeWidth={2.5} />
        Volver
      </Link>

      <div
        className={`relative z-10 w-full max-w-[460px] flex flex-col items-center px-4 transition-all duration-700 ease-out ${fade ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`}
      >
        <div className="w-full bg-white/70 dark:bg-black/40 backdrop-blur-3xl border border-gray-200/60 dark:border-white/10 rounded-[2rem] p-6 sm:p-8 shadow-[0_30px_80px_rgba(0,0,0,0.06)] dark:shadow-2xl relative overflow-hidden">
          
          <div className="flex w-full mb-6 relative">
            <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gray-200 dark:bg-white/10" />
            <button
              type="button"
              onClick={() => setActiveTab("login")}
              className={`flex-1 pb-3 text-[12px] font-sora font-bold uppercase tracking-wider transition-colors relative z-10 ${activeTab === "login" ? "text-black dark:text-white" : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"}`}
            >
              Ingresar
              {activeTab === "login" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#FF6B00]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("register")}
              className={`flex-1 pb-3 text-[12px] font-sora font-bold uppercase tracking-wider transition-colors relative z-10 ${activeTab === "register" ? "text-black dark:text-white" : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"}`}
            >
              Registrarse
              {activeTab === "register" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#FF6B00]" />
              )}
            </button>
          </div>

          {activeTab === "login" && (
            <div className="animate-in fade-in zoom-in-95 duration-300 relative z-10">
              <h2 className="text-black dark:text-white font-sora text-[22px] font-bold tracking-tight mb-1">¡Bienvenido de vuelta!</h2>
              <p className="text-gray-500 dark:text-gray-400 text-[13px] font-medium mb-6">Ingresa tus credenciales para continuar</p>

              <form onSubmit={handleLogin} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-gray-600 dark:text-gray-400 text-[11px] font-bold tracking-wide ml-1">Correo electrónico</label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#FF6B00] transition-colors">
                      <Mail size={16} strokeWidth={2} />
                    </div>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ejemplo@correo.com"
                      className="w-full h-[48px] bg-gray-50/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl pl-11 pr-4 text-black dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all text-[14px] font-medium"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-gray-600 dark:text-gray-400 text-[11px] font-bold tracking-wide ml-1">Contraseña</label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#FF6B00] transition-colors">
                      <Lock size={16} strokeWidth={2} />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-[48px] bg-gray-50/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl pl-11 pr-11 text-black dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all text-[14px] font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-black dark:hover:text-white transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={16} strokeWidth={2} /> : <Eye size={16} strokeWidth={2} />}
                    </button>
                  </div>
                  <div className="flex justify-end mt-1">
                    <a href="#" className="text-[#FF6B00] text-[12px] font-bold hover:underline transition-all">
                      ¿Olvidaste tu contraseña?
                    </a>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-[48px] mt-2 bg-[#FF6B00] hover:bg-[#E55A00] active:scale-[0.98] text-white font-sora font-bold uppercase rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:pointer-events-none tracking-widest text-[12px] shadow-[0_0_20px_rgba(255,107,0,0.2)]"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : "INGRESAR"}
                </button>
              </form>

              <div className="flex items-center gap-4 my-6">
                <div className="flex-1 h-[1px] bg-gray-200 dark:bg-white/10" />
                <span className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase tracking-widest">O continúa con</span>
                <div className="flex-1 h-[1px] bg-gray-200 dark:bg-white/10" />
              </div>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full h-[48px] flex items-center justify-center gap-3 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/10 text-black dark:text-white font-sora text-[11px] font-bold uppercase tracking-widest rounded-xl transition-all active:scale-[0.98] disabled:opacity-50 shadow-sm"
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
                    <g transform="matrix(1, 0, 0, 1, 27.009001, -39.238998)">
                      <path fill="#4285F4" d="M -3.264 51.509 C -3.264 50.719 -3.334 49.969 -3.454 49.239 L -14.754 49.239 L -14.754 53.749 L -8.284 53.749 C -8.574 55.229 -9.424 56.479 -10.684 57.329 L -10.684 60.329 L -6.824 60.329 C -4.564 58.239 -3.264 55.159 -3.264 51.509 Z" />
                      <path fill="#34A853" d="M -14.754 63.239 C -11.514 63.239 -8.804 62.159 -6.824 60.329 L -10.684 57.329 C -11.764 58.049 -13.134 58.489 -14.754 58.489 C -17.884 58.489 -20.534 56.379 -21.484 53.529 L -25.464 53.529 L -25.464 56.619 C -23.494 60.539 -19.444 63.239 -14.754 63.239 Z" />
                      <path fill="#FBBC05" d="M -21.484 53.529 C -21.734 52.809 -21.864 52.039 -21.864 51.239 C -21.864 50.439 -21.724 49.669 -21.484 48.949 L -21.484 45.859 L -25.464 45.859 C -26.284 47.479 -26.754 49.299 -26.754 51.239 C -26.754 53.179 -26.284 54.999 -25.464 56.619 L -21.484 53.529 Z" />
                      <path fill="#EA4335" d="M -14.754 43.989 C -12.984 43.989 -11.404 44.599 -10.154 45.789 L -6.734 42.369 C -8.804 40.429 -11.514 39.239 -14.754 39.239 C -19.444 39.239 -23.494 41.939 -25.464 45.859 L -21.484 48.949 C -20.534 46.099 -17.884 43.989 -14.754 43.989 Z" />
                    </g>
                  </svg>
                  Continuar con Google
                </button>
              </div>
            </div>
          )}

          {activeTab === "register" && (
            <div className="animate-in fade-in zoom-in-95 duration-300 relative z-10">
              <h2 className="text-black dark:text-white font-sora text-[22px] font-bold tracking-tight mb-1">Crea tu cuenta</h2>
              <p className="text-gray-500 dark:text-gray-400 text-[13px] font-medium mb-6">Comienza a gestionar tus obras como un profesional</p>

              <form onSubmit={handleRegister} className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex flex-col gap-1.5 flex-1">
                    <label className="text-gray-600 dark:text-gray-400 text-[11px] font-bold tracking-wide ml-1">Nombre Empresa</label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#FF6B00] transition-colors">
                        <UserIcon size={16} strokeWidth={2} />
                      </div>
                      <input
                        type="text"
                        required
                        value={empresa}
                        onChange={(e) => setEmpresa(e.target.value)}
                        placeholder="Constructora SPA"
                        className="w-full h-[48px] bg-gray-50/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl pl-11 pr-4 text-black dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all text-[14px] font-medium"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 flex-1">
                    <label className="text-gray-600 dark:text-gray-400 text-[11px] font-bold tracking-wide ml-1">RUT Empresa</label>
                    <input
                      type="text"
                      required
                      value={rut}
                      onChange={(e) => setRut(e.target.value)}
                      placeholder="76.123.456-7"
                      className="w-full h-[48px] bg-gray-50/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-4 text-black dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all text-[14px] font-medium"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-gray-600 dark:text-gray-400 text-[11px] font-bold tracking-wide ml-1">Correo administrador</label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#FF6B00] transition-colors">
                      <Mail size={16} strokeWidth={2} />
                    </div>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="admin@correo.com"
                      className="w-full h-[48px] bg-gray-50/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl pl-11 pr-4 text-black dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all text-[14px] font-medium"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-gray-600 dark:text-gray-400 text-[11px] font-bold tracking-wide ml-1">Contraseña segura</label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#FF6B00] transition-colors">
                      <Lock size={16} strokeWidth={2} />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-[48px] bg-gray-50/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl pl-11 pr-11 text-black dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all text-[14px] font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-black dark:hover:text-white transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={16} strokeWidth={2} /> : <Eye size={16} strokeWidth={2} />}
                    </button>
                  </div>
                </div>

                <div className="mt-2 flex items-start gap-3 px-1">
                  <div className="flex items-center h-5 mt-0.5">
                    <input
                      id="terms"
                      type="checkbox"
                      checked={aceptaTerminos}
                      onChange={(e) => setAceptaTerminos(e.target.checked)}
                      className="w-4 h-4 bg-white border border-gray-300 dark:bg-white/5 dark:border-white/20 rounded cursor-pointer accent-[#FF6B00]"
                    />
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                    <label htmlFor="terms" className="cursor-pointer">
                      He leído y acepto expresamente los{" "}
                      <Link href="/legal/terminos" target="_blank" className="text-[#FF6B00] font-bold hover:underline">Términos de Servicio</Link>
                      {" "}y la{" "}
                      <Link href="/legal/privacidad" target="_blank" className="text-[#FF6B00] font-bold hover:underline">Política de Privacidad</Link>
                      {" "}para el tratamiento de datos.
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-[48px] mt-2 bg-[#FF6B00] hover:bg-[#E55A00] active:scale-[0.98] text-white font-sora font-bold uppercase rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:pointer-events-none tracking-widest text-[12px] shadow-[0_0_20px_rgba(255,107,0,0.2)]"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : "CREAR CUENTA AHORA"}
                </button>
              </form>
            </div>
          )}

          <div className="mt-6 pt-5 flex flex-col items-center justify-center gap-2 border-t border-gray-200 dark:border-white/10 relative z-10">
            <div className="flex items-center gap-2">
              <Shield size={16} className="text-gray-400" strokeWidth={2} />
              <p className="text-gray-500 dark:text-gray-400 text-[12px] text-center font-bold tracking-wide">
                Tus datos están protegidos con seguridad avanzada
              </p>
            </div>
            <p className="text-gray-400 dark:text-gray-600 text-[11px] font-bold text-center uppercase tracking-widest">
              Protegido bajo Ley N° 21.719
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
