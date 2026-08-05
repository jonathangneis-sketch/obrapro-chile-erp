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
  User as UserIcon,
  Shield,
  Building2,
  ArrowLeft,
  Zap,
} from "lucide-react";
import { validarRUT } from "@/lib/security/rut";
// ── Bloqueo de intentos de login (anti fuerza-bruta, complementa el rate
// limit por IP del servidor en proxy.ts) ──────────────────────────────────
// Se guarda en localStorage por navegador, NO por correo — así el contador
// nunca revela si un correo específico existe o cuántas veces se probó.
const LOGIN_LOCKOUT_KEY = "obrapro_login_attempts";
const MAX_INTENTOS = 5;
const LOCKOUT_MS = 60_000; // 1 minuto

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

// ── Política de contraseña — ERP con datos financieros (SII, Previred):
// Firebase por sí solo solo exige 6 caracteres (permitiría "123456"). Se
// exige un mínimo real en el frontend antes de crear la cuenta. ──────────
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
  const [tipoCuenta, setTipoCuenta] = useState<"empresa" | "personal">(
    "empresa",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fade] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [rut, setRut] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = useState("");
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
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
    if (!email || !password) {
      toast.error("Por favor completa todos los campos");
      return;
    }
    if (segundosBloqueo > 0) {
      toast.error(`Espera ${segundosBloqueo}s antes de volver a intentar.`);
      return;
    }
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
        toast.error(`Demasiados intentos fallidos. Espera ${Math.ceil(LOCKOUT_MS / 1000)}s antes de volver a intentar.`);
      } else {
        guardarEstadoIntentos({ intentos: nuevosIntentos, bloqueadoHasta: 0 });
        toast.error(
          (err instanceof Error ? err.message : null) || "Correo o contraseña incorrectos.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regEmail || !regPassword) {
      toast.error("Por favor completa el correo y la contraseña");
      return;
    }
    if (tipoCuenta === "empresa" && (!empresa || !rut)) {
      toast.error("Por favor completa los datos de la empresa");
      return;
    }
    if (tipoCuenta === "empresa" && !validarRUT(rut)) {
      toast.error("El RUT de la empresa no es válido. Revisa el dígito verificador.");
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      toast.error("Las contraseñas no coinciden.");
      return;
    }
    if (!passwordEsSegura(regPassword)) {
      toast.error(
        `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres, una mayúscula y un número.`,
      );
      return;
    }
    if (!aceptaTerminos) {
      toast.error(
        "Debes aceptar los Términos de Servicio y Política de Privacidad",
      );
      return;
    }
    try {
      setLoading(true);
      await signUpWithEmail(regEmail, regPassword, "Admin");
      const currentUser = auth.currentUser;
      if (currentUser) {
        const orgId = orgPersonalId(currentUser.uid);
        await AuthRepository.createUserAndOrganization(
          currentUser.uid,
          regEmail,
          orgId,
          tipoCuenta,
          empresa,
          rut,
        );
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
      toast.error(
        (err instanceof Error ? err.message : null) ||
          "Error al registrar la cuenta.",
      );
    } finally {
      setLoading(false);
    }
  };
  const handleResetPassword = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error(
        "Por favor, ingresa tu correo electrónico arriba para restablecer tu contraseña",
      );
      return;
    }
    try {
      setLoading(true);
      await resetPassword(email);
      toast.success(
        "Te hemos enviado un correo para restablecer tu contraseña",
      );
    } catch (err: unknown) {
      toast.error(
        (err instanceof Error ? err.message : null) ||
          "Error al restablecer contraseña",
      );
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
      toast.error(
        "Error al conectar con Google. Si usas Brave o Adblock, desactívalo o usa correo.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    try {
      setLoading(true);
      await signInAsGuest();
      toast.success("🚀 Bienvenido al Modo Demo Sandbox 10x (Fricción Cero)");
    } catch (err: unknown) {
      console.error(err);
      toast.error("Error al iniciar modo demo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center overflow-hidden bg-[var(--bg-base)] text-[var(--text-primary)] selection:bg-[var(--primary)] selection:text-[var(--text-primary)] font-inter transition-colors duration-500">
      {" "}
      <Toaster theme="system" richColors position="top-center" />{" "}
      {/* High-End Animated Background */}{" "}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0 bg-[var(--bg-base)]">
        {" "}
        {/* Animated Orbs */}{" "}
        <div
          className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-br from-[var(--accent)]/20 to-[var(--primary)]/20 dark:from-[var(--accent)]/15 dark:to-[var(--primary)]/15 blur-[120px] animate-pulse"
          style={{ animationDuration: "8s" }}
        />{" "}
        <div
          className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-tl from-[var(--primary)]/10 to-[var(--accent)]/10 dark:from-[var(--primary)]/15 dark:to-[var(--accent)]/15 blur-[150px] animate-pulse"
          style={{ animationDuration: "10s", animationDelay: "2s" }}
        />{" "}
        {/* Premium Grid overlay */}{" "}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.03)_1px,transparent_1px)] dark:bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)]" />{" "}
        {/* Monumental High-End Brand Presence */}{" "}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[55%] flex flex-col items-center justify-center w-full pointer-events-none select-none z-0 overflow-hidden">
          {" "}
          <div className="relative flex justify-center w-full">
            {" "}
            {/* Outline layer for structural tech feel */}{" "}
            <div
              className="font-sora font-black text-[22vw] leading-none tracking-tighter text-[var(--text-primary)]/5 /5"
              style={{
                WebkitTextStroke: "1px rgba(150,150,150,0.1)",
                color: "transparent",
              }}
            >
              {" "}
              OBRAPRO{" "}
            </div>{" "}
            {/* Solid overlay with metallic gradient fade */}{" "}
            <div className="absolute inset-0 flex justify-center font-sora font-black text-[22vw] leading-none tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-black/20 via-black/5 to-transparent dark:from-white/20 dark:via-white/5 dark:to-transparent">
              {" "}
              OBRAPRO{" "}
            </div>{" "}
          </div>{" "}
          <div className="font-sora font-bold text-[2vw] tracking-[1em] uppercase text-[var(--text-primary)]/20 /20 mt-2 ml-4">
            {" "}
            Sistema Operativo{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      {/* Botón Volver */}{" "}
      <Link
        href="/"
        className="absolute top-6 left-6 sm:top-8 sm:left-8 z-50 flex items-center gap-3 text-[var(--text-secondary)] dark:text-[var(--text-muted)] hover:text-[var(--text-primary)] dark:hover:text-[var(--text-primary)] transition-all text-[13px] font-bold tracking-wide px-5 py-2.5 rounded-full hover:bg-[var(--bg-muted)] dark:hover:bg-[var(--bg-base)]/10 border border-transparent"
      >
        {" "}
        <ArrowLeft size={18} strokeWidth={2.5} /> Volver{" "}
      </Link>{" "}
      <div
        className={`relative z-10 w-full max-w-[460px] flex flex-col items-center px-4 transition-all duration-700 ease-out ${fade ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`}
      >
        {" "}
        <div className="w-full bg-[var(--bg-base)]/70 /40 backdrop-blur-3xl border border-[var(--border-default)]/60 rounded-[2rem] p-6 sm:p-8 shadow-[0_30px_80px_rgba(0,0,0,0.06)] dark:shadow-2xl relative overflow-hidden">
          {" "}
          <div className="flex w-full mb-6 relative">
            {" "}
            <div className="absolute bottom-0 left-0 w-full h-[1px] bg-[var(--bg-muted)] dark:bg-[var(--bg-base)]/10" />{" "}
            <button
              type="button"
              onClick={() => setActiveTab("login")}
              className={`flex-1 pb-3 text-[12px] font-sora font-bold uppercase tracking-wider transition-colors relative z-10 ${activeTab === "login" ? "text-[var(--text-primary)] " : "text-[var(--text-muted)] hover:text-[var(--text-secondary)] dark:hover:text-[var(--text-muted)]"}`}
            >
              {" "}
              Ingresar{" "}
              {activeTab === "login" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[var(--accent)]" />
              )}{" "}
            </button>{" "}
            <button
              type="button"
              onClick={() => setActiveTab("register")}
              className={`flex-1 pb-3 text-[12px] font-sora font-bold uppercase tracking-wider transition-colors relative z-10 ${activeTab === "register" ? "text-[var(--text-primary)] " : "text-[var(--text-muted)] hover:text-[var(--text-secondary)] dark:hover:text-[var(--text-muted)]"}`}
            >
              {" "}
              Registrarse{" "}
              {activeTab === "register" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[var(--accent)]" />
              )}{" "}
            </button>{" "}
          </div>{" "}
          {activeTab === "login" && (
            <div className="animate-in fade-in zoom-in-95 duration-300 relative z-10">
              {" "}
              <h2 className="text-[var(--text-primary)] font-sora text-[22px] font-bold tracking-tight mb-1">
                ¡Bienvenido de vuelta!
              </h2>{" "}
              <p className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[13px] font-medium mb-6">
                Ingresa tus credenciales para continuar
              </p>{" "}
              <form onSubmit={handleLogin} className="flex flex-col gap-4">
                {" "}
                <div className="flex flex-col gap-1.5">
                  {" "}
                  <label className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[11px] font-bold tracking-wide ml-1">
                    Correo electrónico
                  </label>{" "}
                  <div className="relative group">
                    {" "}
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[var(--text-muted)] group-focus-within:text-[var(--accent)] transition-colors">
                      {" "}
                      <Mail size={16} strokeWidth={2} />{" "}
                    </div>{" "}
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ejemplo@correo.com"
                      className="w-full h-[48px] bg-[var(--bg-base)]/50 dark:bg-[var(--bg-base)]/5 border border-[var(--border-default)] rounded-xl pl-11 pr-4 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-[14px] font-medium"
                    />{" "}
                  </div>{" "}
                </div>{" "}
                <div className="flex flex-col gap-1.5">
                  {" "}
                  <label className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[11px] font-bold tracking-wide ml-1">
                    Contraseña
                  </label>{" "}
                  <div className="relative group">
                    {" "}
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[var(--text-muted)] group-focus-within:text-[var(--accent)] transition-colors">
                      {" "}
                      <Lock size={16} strokeWidth={2} />{" "}
                    </div>{" "}
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-[48px] bg-[var(--bg-base)]/50 dark:bg-[var(--bg-base)]/5 border border-[var(--border-default)] rounded-xl pl-11 pr-11 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-[14px] font-medium"
                    />{" "}
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-[var(--text-muted)] hover:text-[var(--text-primary)] dark:hover:text-[var(--text-primary)] transition-colors"
                      tabIndex={-1}
                    >
                      {" "}
                      {showPassword ? (
                        <EyeOff size={16} strokeWidth={2} />
                      ) : (
                        <Eye size={16} strokeWidth={2} />
                      )}{" "}
                    </button>{" "}
                  </div>{" "}
                  <div className="flex justify-end mt-1">
                    {" "}
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      className="text-[var(--accent)] text-[12px] font-bold hover:underline transition-all focus:outline-none"
                    >
                      {" "}
                      ¿Olvidaste tu contraseña?{" "}
                    </button>{" "}
                  </div>{" "}
                </div>{" "}
                <button
                  type="submit"
                  disabled={loading || segundosBloqueo > 0}
                  className="w-full h-[48px] mt-2 bg-[var(--accent)] hover:brightness-[0.93] active:scale-[0.98] text-white font-sora font-bold uppercase rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:pointer-events-none tracking-widest text-[12px] shadow-[0_0_20px_rgba(255,107,0,0.2)]"
                >
                  {" "}
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : segundosBloqueo > 0 ? (
                    `ESPERA ${segundosBloqueo}s`
                  ) : (
                    "INGRESAR"
                  )}{" "}
                </button>{" "}
                {segundosBloqueo > 0 && (
                  <p className="text-[11px] text-amber-600 text-center -mt-2">
                    Demasiados intentos fallidos. Por seguridad, espera {segundosBloqueo}s antes de volver a intentar.
                  </p>
                )}{" "}
              </form>{" "}
              <div className="flex items-center gap-4 my-6">
                {" "}
                <div className="flex-1 h-[1px] bg-[var(--bg-muted)] dark:bg-[var(--bg-base)]/10" />{" "}
                <span className="text-[var(--text-muted)] dark:text-[var(--text-secondary)] text-[10px] font-bold uppercase tracking-widest">
                  O continúa con
                </span>{" "}
                <div className="flex-1 h-[1px] bg-[var(--bg-muted)] dark:bg-[var(--bg-base)]/10" />{" "}
              </div>{" "}
              <div className="flex flex-col gap-3">
                {" "}
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full h-[48px] flex items-center justify-center gap-3 bg-[var(--bg-base)] dark:bg-[var(--bg-base)]/5 border border-[var(--border-default)] hover:bg-[var(--bg-base)] dark:hover:bg-[var(--bg-base)]/10 text-[var(--text-primary)] font-sora text-[11px] font-bold uppercase tracking-widest rounded-xl transition-all active:scale-[0.98] disabled:opacity-50 shadow-sm"
                >
                  {" "}
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    {" "}
                    <g transform="matrix(1, 0, 0, 1, 27.009001, -39.238998)">
                      {" "}
                      <path
                        fill="#4285F4"
                        d="M -3.264 51.509 C -3.264 50.719 -3.334 49.969 -3.454 49.239 L -14.754 49.239 L -14.754 53.749 L -8.284 53.749 C -8.574 55.229 -9.424 56.479 -10.684 57.329 L -10.684 60.329 L -6.824 60.329 C -4.564 58.239 -3.264 55.159 -3.264 51.509 Z"
                      />{" "}
                      <path
                        fill="#34A853"
                        d="M -14.754 63.239 C -11.514 63.239 -8.804 62.159 -6.824 60.329 L -10.684 57.329 C -11.764 58.049 -13.134 58.489 -14.754 58.489 C -17.884 58.489 -20.534 56.379 -21.484 53.529 L -25.464 53.529 L -25.464 56.619 C -23.494 60.539 -19.444 63.239 -14.754 63.239 Z"
                      />{" "}
                      <path
                        fill="#FBBC05"
                        d="M -21.484 53.529 C -21.734 52.809 -21.864 52.039 -21.864 51.239 C -21.864 50.439 -21.724 49.669 -21.484 48.949 L -21.484 45.859 L -25.464 45.859 C -26.284 47.479 -26.754 49.299 -26.754 51.239 C -26.754 53.179 -26.284 54.999 -25.464 56.619 L -21.484 53.529 Z"
                      />{" "}
                      <path
                        fill="#EA4335"
                        d="M -14.754 43.989 C -12.984 43.989 -11.404 44.599 -10.154 45.789 L -6.734 42.369 C -8.804 40.429 -11.514 39.239 -14.754 39.239 C -19.444 39.239 -23.494 41.939 -25.464 45.859 L -21.484 48.949 C -20.534 46.099 -17.884 43.989 -14.754 43.989 Z"
                      />{" "}
                    </g>{" "}
                  </svg>{" "}
                  Continuar con Google{" "}
                </button>{" "}
              </div>{" "}
            </div>
          )}{" "}
          {activeTab === "register" && (
            <div className="animate-in fade-in zoom-in-95 duration-300 relative z-10">
              {" "}
              <h2 className="text-[var(--text-primary)] font-sora text-[22px] font-bold tracking-tight mb-1">
                Crea tu cuenta
              </h2>{" "}
              <p className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[13px] font-medium mb-5">
                Comienza a gestionar tus obras como un profesional
              </p>{" "}
              {/* Account Type Selector */}{" "}
              <div
                className="flex p-1 rounded-xl mb-6"
                style={{
                  background: "var(--bg-muted, rgba(241, 245, 249, 0.5))",
                }}
              >
                {" "}
                <button
                  type="button"
                  onClick={() => setTipoCuenta("empresa")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-[11.5px] font-bold uppercase tracking-wider rounded-lg transition-all`}
                  style={{
                    background:
                      tipoCuenta === "empresa"
                        ? "var(--bg-base, #ffffff)"
                        : "transparent",
                    color:
                      tipoCuenta === "empresa"
                        ? "var(--text-primary, #1e293b)"
                        : "var(--text-secondary, #64748b)",
                    boxShadow:
                      tipoCuenta === "empresa"
                        ? "0 1px 3px rgba(0,0,0,0.08)"
                        : "none",
                  }}
                >
                  {" "}
                  <Building2 size={14} /> Empresa{" "}
                </button>{" "}
                <button
                  type="button"
                  onClick={() => setTipoCuenta("personal")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-[11.5px] font-bold uppercase tracking-wider rounded-lg transition-all`}
                  style={{
                    background:
                      tipoCuenta === "personal"
                        ? "var(--bg-base, #ffffff)"
                        : "transparent",
                    color:
                      tipoCuenta === "personal"
                        ? "var(--text-primary, #1e293b)"
                        : "var(--text-secondary, #64748b)",
                    boxShadow:
                      tipoCuenta === "personal"
                        ? "0 1px 3px rgba(0,0,0,0.08)"
                        : "none",
                  }}
                >
                  {" "}
                  <UserIcon size={14} /> Independiente{" "}
                </button>{" "}
              </div>{" "}
              <form onSubmit={handleRegister} className="flex flex-col gap-4">
                {" "}
                {tipoCuenta === "empresa" && (
                  <div className="flex flex-col sm:flex-row gap-4 animate-in fade-in zoom-in-95 duration-200">
                    {" "}
                    <div className="flex flex-col gap-1.5 flex-1">
                      {" "}
                      <label className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[11px] font-bold tracking-wide ml-1">
                        Nombre Empresa
                      </label>{" "}
                      <div className="relative group">
                        {" "}
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[var(--text-muted)] group-focus-within:text-[var(--accent)] transition-colors">
                          {" "}
                          <UserIcon size={16} strokeWidth={2} />{" "}
                        </div>{" "}
                        <input
                          type="text"
                          required
                          value={empresa}
                          onChange={(e) => setEmpresa(e.target.value)}
                          placeholder="Constructora SPA"
                          className="w-full h-[48px] bg-[var(--bg-base)]/50 dark:bg-[var(--bg-base)]/5 border border-[var(--border-default)] rounded-xl pl-11 pr-4 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-[14px] font-medium"
                        />{" "}
                      </div>{" "}
                    </div>{" "}
                    <div className="flex flex-col gap-1.5 flex-1">
                      {" "}
                      <label className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[11px] font-bold tracking-wide ml-1">
                        RUT Empresa
                      </label>{" "}
                      <input
                        type="text"
                        required
                        value={rut}
                        onChange={(e) => setRut(e.target.value)}
                        placeholder="76.123.456-7"
                        className="w-full h-[48px] bg-[var(--bg-base)]/50 dark:bg-[var(--bg-base)]/5 border border-[var(--border-default)] rounded-xl px-4 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-[14px] font-medium"
                      />{" "}
                    </div>{" "}
                  </div>
                )}{" "}
                <div className="flex flex-col gap-1.5">
                  {" "}
                  <label className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[11px] font-bold tracking-wide ml-1">
                    Correo administrador
                  </label>{" "}
                  <div className="relative group">
                    {" "}
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[var(--text-muted)] group-focus-within:text-[var(--accent)] transition-colors">
                      {" "}
                      <Mail size={16} strokeWidth={2} />{" "}
                    </div>{" "}
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="admin@correo.com"
                      className="w-full h-[48px] bg-[var(--bg-base)]/50 dark:bg-[var(--bg-base)]/5 border border-[var(--border-default)] rounded-xl pl-11 pr-4 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-[14px] font-medium"
                    />{" "}
                  </div>{" "}
                </div>{" "}
                <div className="flex flex-col gap-1.5">
                  {" "}
                  <label className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[11px] font-bold tracking-wide ml-1">
                    Contraseña segura
                  </label>{" "}
                  <div className="relative group">
                    {" "}
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[var(--text-muted)] group-focus-within:text-[var(--accent)] transition-colors">
                      {" "}
                      <Lock size={16} strokeWidth={2} />{" "}
                    </div>{" "}
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-[48px] bg-[var(--bg-base)]/50 dark:bg-[var(--bg-base)]/5 border border-[var(--border-default)] rounded-xl pl-11 pr-11 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-[14px] font-medium"
                    />{" "}
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-[var(--text-muted)] hover:text-[var(--text-primary)] dark:hover:text-[var(--text-primary)] transition-colors"
                      tabIndex={-1}
                    >
                      {" "}
                      {showPassword ? (
                        <EyeOff size={16} strokeWidth={2} />
                      ) : (
                        <Eye size={16} strokeWidth={2} />
                      )}{" "}
                    </button>{" "}
                  </div>{" "}
                  <p className="text-[10.5px] text-[var(--text-muted)] ml-1 mt-1">
                    Mínimo {PASSWORD_MIN_LENGTH} caracteres, una mayúscula y un número.
                  </p>{" "}
                </div>{" "}
                <div className="flex flex-col gap-1.5">
                  {" "}
                  <label className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[11px] font-bold tracking-wide ml-1">
                    Confirmar contraseña
                  </label>{" "}
                  <div className="relative group">
                    {" "}
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[var(--text-muted)] group-focus-within:text-[var(--accent)] transition-colors">
                      {" "}
                      <Lock size={16} strokeWidth={2} />{" "}
                    </div>{" "}
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={regPasswordConfirm}
                      onChange={(e) => setRegPasswordConfirm(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-[48px] bg-[var(--bg-base)]/50 dark:bg-[var(--bg-base)]/5 border border-[var(--border-default)] rounded-xl pl-11 pr-4 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-[14px] font-medium"
                    />{" "}
                  </div>{" "}
                </div>{" "}
                <div
                  className="mt-2 flex items-start gap-3 px-1 cursor-pointer group"
                  onClick={() => setAceptaTerminos(!aceptaTerminos)}
                >
                  {" "}
                  <div
                    className={`relative flex items-center justify-center min-w-[20px] w-5 h-5 mt-0.5 rounded-[6px] border transition-all duration-300 ${aceptaTerminos ? "bg-[var(--accent)] border-[var(--accent)] shadow-[0_0_10px_rgba(255,107,0,0.3)]" : "bg-[var(--bg-base)] border-[var(--border-default)] dark:bg-[var(--bg-base)]/5 group-hover:border-[var(--accent)]/50"}`}
                  >
                    {" "}
                    <svg
                      className={`w-3.5 h-3.5 text-white transition-all duration-300 ${aceptaTerminos ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={3.5}
                    >
                      {" "}
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />{" "}
                    </svg>{" "}
                  </div>{" "}
                  <div className="text-[11.5px] text-[var(--text-secondary)] dark:text-[var(--text-muted)] leading-relaxed select-none">
                    {" "}
                    He leído y acepto expresamente los{" "}
                    <Link
                      href="/legal/terminos"
                      target="_blank"
                      className="text-[var(--text-primary)] font-semibold underline decoration-[var(--border-default)] underline-offset-2 hover:decoration-[var(--accent)] dark:hover:decoration-[var(--accent)] transition-colors"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Términos de Servicio
                    </Link>{" "}
                    y la{" "}
                    <Link
                      href="/legal/privacidad"
                      target="_blank"
                      className="text-[var(--text-primary)] font-semibold underline decoration-[var(--border-default)] underline-offset-2 hover:decoration-[var(--accent)] dark:hover:decoration-[var(--accent)] transition-colors"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Política de Privacidad
                    </Link>{" "}
                    para el tratamiento de datos.{" "}
                  </div>{" "}
                </div>{" "}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-[48px] mt-2 bg-[var(--accent)] hover:brightness-[0.93] active:scale-[0.98] text-white font-sora font-bold uppercase rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:pointer-events-none tracking-widest text-[12px] shadow-[0_0_20px_rgba(255,107,0,0.2)]"
                >
                  {" "}
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    "CREAR CUENTA AHORA"
                  )}{" "}
                </button>{" "}
              </form>{" "}
            </div>
          )}{" "}
          {/* Acceso invitado — antes era un botón hero (naranjo, ancho
              completo) que competía visualmente con "Ingresar"/"Crear
              cuenta" en un ERP de producción. Se baja a link discreto,
              acorde a un entorno corporativo. El botón "biométrico" que
              vivía aquí simulaba un escaneo de huella con un setTimeout y
              texto hardcodeado ("Residente Las Condes") y en realidad solo
              llamaba a signInAsGuest() — teatro puro, sin WebAuthn real
              detrás. Se retira. */}
          <div className="mt-6 pt-4 border-t border-[var(--border-default)] relative z-10 flex justify-center">
            <button
              type="button"
              onClick={handleGuestLogin}
              disabled={loading}
              className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-50"
            >
              <Zap size={12} />
              Acceso para invitados (modo demo)
            </button>
          </div>

          <div className="mt-5 pt-4 flex flex-col items-center justify-center gap-2 border-t border-[var(--border-default)]/60 relative z-10">
            {" "}
            <div className="flex items-center gap-2">
              {" "}
              <Shield
                size={16}
                className="text-[var(--text-muted)]"
                strokeWidth={2}
              />{" "}
              <p className="text-[var(--text-secondary)] dark:text-[var(--text-muted)] text-[12px] text-center font-bold tracking-wide">
                {" "}
                Tus datos están protegidos con seguridad avanzada{" "}
              </p>{" "}
            </div>{" "}
            <p className="text-[var(--text-muted)] dark:text-[var(--text-secondary)] text-[11px] font-bold text-center uppercase tracking-widest">
              {" "}
              Protegido bajo Ley N° 21.719{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
