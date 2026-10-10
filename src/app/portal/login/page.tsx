"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  ShieldAlert,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  FileText,
  FolderOpen,
  Users,
  User,
  Headphones,
  HelpCircle,
  Layers,
  ArrowLeft,
} from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import Link from "next/link";
import { motion } from "framer-motion";
import { validarRUT } from "@/lib/security/rut";

export default function PortalLogin() {
  const router = useRouter();
  const { user, cargando, disponible, entrar, recuperarClave } =
    usePortalSession();

  /**
   * Convierte un RUT ingresado por el usuario al formato de email interno que
   * espera Firebase Auth. Si ya viene como email, lo devuelve tal cual.
   * Centralizado para que `handleLogin` y `handleRecuperar` no dupliquen la
   * heurística.
   */
  function resolverLoginEmail(input: string): string {
    const trimmed = input.trim().toLowerCase();
    const soloNumerosYK = input.replace(/[^0-9Kk]/g, "").toUpperCase();
    const pareceRut =
      soloNumerosYK.length >= 7 &&
      soloNumerosYK.length <= 9 &&
      (input.includes("-") || !input.includes("@"));
    return pareceRut ? `${soloNumerosYK}@portal.obrapro.cl` : trimmed;
  }

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avisoRecuperacion, setAvisoRecuperacion] = useState<string | null>(
    null,
  );
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!cargando && user) router.replace("/portal");
  }, [cargando, user, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAvisoRecuperacion(null);

    if (!email.includes("@") && email.trim() !== "" && !validarRUT(email)) {
      setError("El RUT ingresado no es válido. Revisa el dígito verificador.");
      return;
    }

    setEnviando(true);
    try {
      await entrar(resolverLoginEmail(email), password);
      router.replace("/portal");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo iniciar sesión.",
      );
    } finally {
      setEnviando(false);
    }
  };

  const handleRecuperar = async () => {
    setError(null);
    if (!email.trim()) {
      setError(
        "Escribe tu RUT o correo primero y luego toca “¿Olvidaste tu contraseña?”.",
      );
      return;
    }
    if (!email.includes("@") && !validarRUT(email)) {
      setError("El RUT ingresado no es válido. Revisa el dígito verificador.");
      return;
    }
    try {
      await recuperarClave(resolverLoginEmail(email));
      setAvisoRecuperacion(
        "Si ese RUT tiene una cuenta en el portal, te llegará un enlace para crear una contraseña nueva a tu correo personal.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo enviar el correo.",
      );
    }
  };

  if (cargando) {
    return (
      <div className="flex-1 min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-500/30 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      <style>{`
        footer.portal-footer { display: none !important; }
      `}</style>
      {/*
        Antes había un "auto-scale on short screens" acá que hacía
        transform: scale() sobre la tarjeta en pantallas bajas. transform no
        reduce el tamaño de caja en el flujo del documento — solo lo dibuja
        más chico dentro del mismo espacio reservado — así que la tarjeta
        seguía necesitando scroll exactamente igual que sin el scale, solo
        que se veía más chica. El arreglo real es que la tarjeta ocupe menos
        alto de por sí (paddings/márgenes más ajustados abajo), no un truco
        visual que no cambia cuánto hay que deslizar.
      */}

      <div className="min-h-[100dvh] w-full flex flex-col font-inter bg-[var(--pt-bg)]">
        {/* HEADER INSTITUCIONAL */}
        <header className="h-[60px] bg-white/90 backdrop-blur-xl border-b border-[var(--pt-border)] flex items-center justify-between px-4 sm:px-8 shrink-0 z-20">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] transition-colors border-r border-[var(--pt-border)] pr-4 mr-1"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline text-[11px] font-mono font-bold uppercase tracking-widest">
                VOLVER
              </span>
            </Link>

            <span className="text-[var(--pt-text)]">
              <span className="sm:hidden">
                <ObraProLogo variante="logotipo" alto={30} />
              </span>
              <span className="hidden sm:inline">
                <ObraProLogo variante="completo" alto={34} />
              </span>
            </span>
            <div className="h-5 w-px bg-[var(--pt-border)] hidden md:block"></div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)] hidden md:block pt-num">
              PORTAL DEL TRABAJADOR
            </div>
          </div>
          <div>
            <button className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)] hover:text-[var(--pt-accent)] transition-colors">
              <HelpCircle size={16} />{" "}
              <span className="hidden sm:inline">¿NECESITAS AYUDA?</span>
            </button>
          </div>
        </header>

        {/* MAIN CONTENT */}
        <main className="flex-1 flex w-full relative overflow-hidden bg-[var(--pt-bg)]">
          {/* Fondo estilo Plano Técnico / Construcción (Imagen AI) a todo color y luz */}
          <div
            className="absolute inset-0 z-0 pointer-events-none bg-cover bg-center bg-no-repeat opacity-40"
            style={{
              backgroundImage: `url('/login-bg.jpg')`,
            }}
          />

          {/* Grid secundario fino sobre la imagen */}
          <div
            className="absolute inset-0 z-0 opacity-[0.03] pointer-events-none mix-blend-overlay"
            style={{
              backgroundImage: `
              linear-gradient(to right, #000000 1px, transparent 1px),
              linear-gradient(to bottom, #000000 1px, transparent 1px)
            `,
              backgroundSize: "40px 40px",
            }}
          />

          {/* Sutil overlay claro para legibilidad */}
          <div className="absolute inset-0 z-0 pointer-events-none bg-white/90 backdrop-blur-xl" />

          <div className="w-full flex flex-col lg:flex-row relative z-10">
            {/* LEFT COLUMN */}
            <div className="hidden lg:flex lg:w-1/2 flex-col justify-center px-8 lg:px-10 xl:px-24">
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5 }}
                className="w-full max-w-[480px]"
              >
                <h1 className="font-sora text-[var(--pt-text)] mb-5 tracking-widest leading-[1.05] uppercase">
                  <span className="block text-[28px] xl:text-[36px] font-bold text-[var(--pt-text-muted)] mb-1">
                    PORTAL DEL
                  </span>
                  <span className="block text-[38px] xl:text-[56px] font-black text-[var(--pt-text)]">
                    TRABAJADOR
                  </span>
                </h1>

                {/* Orange accent line */}
                <div className="w-[50px] h-[4px] bg-[var(--pt-accent)] mb-6"></div>

                <p className="text-[var(--pt-text-muted)] text-[12px] font-mono uppercase tracking-wide mb-12 leading-relaxed max-w-[400px]">
                  ACCEDE A TUS LIQUIDACIONES, DOCUMENTOS Y BENEFICIOS DE FORMA
                  SIMPLE Y SEGURA.
                </p>

                {/* BENEFITS */}
                <div className="space-y-6 mb-12">
                  <div className="flex items-center gap-4">
                    <div className="w-[46px] h-[46px] bg-white/90 backdrop-blur-xl flex items-center justify-center shrink-0 border border-[var(--pt-border)] shadow-sm">
                      <FileText
                        className="text-[var(--pt-accent)]"
                        size={20}
                        strokeWidth={1.5}
                      />
                    </div>
                    <div className="leading-snug">
                      <p className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">
                        CONSULTA TUS LIQUIDACIONES
                      </p>
                      <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)]">
                        Y COMPROBANTES
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-[46px] h-[46px] bg-white/90 backdrop-blur-xl flex items-center justify-center shrink-0 border border-[var(--pt-border)] shadow-sm">
                      <FolderOpen
                        className="text-[var(--pt-accent)]"
                        size={20}
                        strokeWidth={1.5}
                      />
                    </div>
                    <div className="leading-snug">
                      <p className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">
                        ACCEDE A TUS DOCUMENTOS
                      </p>
                      <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)]">
                        LABORALES
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-[46px] h-[46px] bg-white/90 backdrop-blur-xl flex items-center justify-center shrink-0 border border-[var(--pt-border)] shadow-sm">
                      <Users
                        className="text-[var(--pt-accent)]"
                        size={20}
                        strokeWidth={1.5}
                      />
                    </div>
                    <div className="leading-snug">
                      <p className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">
                        INFORMACIÓN DE BENEFICIOS
                      </p>
                      <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)]">
                        Y DESCUENTOS
                      </p>
                    </div>
                  </div>
                </div>

                {/* SECURITY BLOCK */}
                <div className="flex items-center gap-4 p-5 bg-white/90 backdrop-blur-xl w-full max-w-[380px] border border-[var(--pt-border)] shadow-sm relative">
                  <ShieldCheck
                    className="text-[var(--pt-text-muted)] shrink-0"
                    size={28}
                    strokeWidth={1.5}
                  />
                  <div className="flex flex-col">
                    <h4 className="font-mono font-bold uppercase tracking-widest text-[11px] mb-1 text-[var(--pt-text)]">
                      TU INFORMACIÓN SIEMPRE SEGURA
                    </h4>
                    <p className="text-[10px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-snug">
                      CUMPLIMOS CON ALTOS ESTÁNDARES DE SEGURIDAD Y PRIVACIDAD
                      DE DATOS.
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* RIGHT COLUMN: LOGIN FORM */}
            <div className="w-full flex-1 lg:flex-none lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative z-10 overflow-y-auto overflow-x-hidden">
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="login-card-container w-full max-w-[440px] bg-white/90 backdrop-blur-xl backdrop-blur-xl flex flex-col flex-shrink-0 border border-[var(--pt-border)] my-auto relative shadow-[var(--pt-shadow)]"
              >
                {/* Tactical corners */}
                <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[var(--pt-accent)]" />
                <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[var(--pt-accent)]" />
                <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[var(--pt-accent)]" />
                <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[var(--pt-accent)]" />

                <div className="px-6 py-8 sm:px-10 sm:py-10 flex-1 relative z-10">
                  {/* ICON & TITLE */}
                  <div className="flex flex-col items-center mb-8">
                    <h2 className="text-[20px] font-black text-[var(--pt-text)] mb-2 font-sora tracking-widest uppercase">
                      BIENVENIDO(A)
                    </h2>
                    <p className="text-center text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] leading-relaxed max-w-[300px]">
                      INGRESA TU RUT PARA VER TUS LIQUIDACIONES Y DOCUMENTOS.
                    </p>
                  </div>

                  {!disponible && (
                    <div className="mb-6 flex gap-3 border border-[var(--pt-warn-border)] bg-[var(--pt-warn-soft)] p-4">
                      <ShieldAlert
                        size={18}
                        className="text-[var(--pt-warn)] shrink-0 mt-0.5"
                      />
                      <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-warn)] leading-relaxed">
                        EL ACCESO NO ESTÁ DISPONIBLE EN ESTE MOMENTO. AVISA A
                        RECURSOS HUMANOS.
                      </p>
                    </div>
                  )}

                  <form onSubmit={handleLogin} className="space-y-5">
                    <div>
                      <label
                        htmlFor="portal-email"
                        className="block text-[11px] font-mono font-bold text-[var(--pt-text)] mb-2.5 uppercase tracking-widest"
                      >
                        USUARIO (RUT)
                      </label>
                      <div className="relative group">
                        <User
                          size={18}
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--pt-text-muted)] group-focus-within:text-[var(--pt-accent)] transition-colors"
                        />
                        <input
                          id="portal-email"
                          type="text"
                          required
                          autoComplete="username"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="EJ: 12345678-9"
                          className="w-full bg-[var(--pt-elevated)] border border-[var(--pt-border)] focus:border-[var(--pt-accent)] pl-[46px] pr-4 h-[52px] text-[13px] font-mono font-bold uppercase tracking-wide focus:outline-none transition-all text-[var(--pt-text)] placeholder:text-[var(--pt-text-muted)] backdrop-blur-md [&:-webkit-autofill]:bg-white/90 backdrop-blur-xl [&:-webkit-autofill]:[-webkit-text-fill-color:var(--pt-text)] [&:-webkit-autofill]:[transition:background-color_5000s_ease-in-out_0s]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="portal-pass"
                        className="block text-[11px] font-mono font-bold text-[var(--pt-text)] mb-2.5 uppercase tracking-widest mt-2"
                      >
                        CONTRASEÑA
                      </label>
                      <div className="relative group">
                        <Lock
                          size={18}
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--pt-text-muted)] group-focus-within:text-[var(--pt-accent)] transition-colors"
                        />
                        <input
                          id="portal-pass"
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full bg-[var(--pt-elevated)] border border-[var(--pt-border)] focus:border-[var(--pt-accent)] pl-[46px] pr-12 h-[52px] text-[18px] tracking-[0.2em] font-mono font-bold focus:outline-none transition-all text-[var(--pt-text)] placeholder:text-[var(--pt-text-muted)] backdrop-blur-md [&:-webkit-autofill]:bg-white/90 backdrop-blur-xl [&:-webkit-autofill]:[-webkit-text-fill-color:var(--pt-text)] [&:-webkit-autofill]:[transition:background-color_5000s_ease-in-out_0s]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-[var(--pt-text-muted)] hover:text-[var(--pt-accent)] transition-colors focus:outline-none"
                          aria-label={
                            showPassword
                              ? "Ocultar contraseña"
                              : "Mostrar contraseña"
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={18} />
                          ) : (
                            <Eye size={18} />
                          )}
                        </button>
                      </div>
                      <div className="flex justify-end mt-3">
                        <button
                          type="button"
                          onClick={handleRecuperar}
                          className="text-[10.5px] font-mono font-bold uppercase tracking-widest text-[var(--pt-accent)] hover:text-[var(--pt-text)] transition-colors opacity-80 hover:opacity-100"
                        >
                          ¿OLVIDASTE TU CONTRASEÑA?
                        </button>
                      </div>
                    </div>

                    {error && (
                      <p
                        role="alert"
                        className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-danger)] bg-[var(--pt-danger-soft)] border border-[var(--pt-danger-border)] px-4 py-3 mt-4"
                      >
                        {error}
                      </p>
                    )}
                    {avisoRecuperacion && (
                      <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-ok)] bg-[var(--pt-ok-soft)] border border-[var(--pt-ok-border)] px-4 py-3 mt-4">
                        {avisoRecuperacion}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={enviando || !disponible || !email || !password}
                      className="w-full bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] text-[var(--pt-text)] border-2 border-[var(--pt-accent)] hover:border-[var(--pt-accent-hover)] h-[56px] text-[14px] font-mono font-black uppercase tracking-[0.15em] transition-all disabled:opacity-50 mt-8 flex justify-center items-center gap-3 shadow-[var(--pt-accent-shadow)]"
                    >
                      {enviando ? (
                        <div className="w-5 h-5 border-2 border-[var(--pt-border)] border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          ENTRAR AL PORTAL{" "}
                          <ArrowRight size={18} strokeWidth={2.5} />
                        </>
                      )}
                    </button>
                  </form>

                  <div className="mt-8 flex items-center justify-center gap-3 opacity-30">
                    <div className="h-px bg-[var(--pt-border)] flex-1"></div>
                    <div className="w-1.5 h-1.5 border-[1px] border-[var(--pt-border)]"></div>
                    <div className="h-px bg-[var(--pt-border)] flex-1"></div>
                  </div>

                  <div className="mt-8">
                    <button className="w-full flex items-center justify-center gap-3 bg-white/90 backdrop-blur-xl border border-[var(--pt-border)] hover:border-[var(--pt-accent)] hover:bg-[var(--pt-elevated)] text-[var(--pt-text-soft)] h-[48px] transition-all text-[11px] font-mono font-bold uppercase tracking-widest">
                      <Headphones
                        size={16}
                        className="text-[var(--pt-accent)]"
                      />
                      ¿NECESITAS AYUDA? CONTACTAR RR.HH.
                    </button>
                  </div>
                </div>

                {/* Card Footer Text */}
                <div className="bg-[var(--pt-elevated)] border-t border-[var(--pt-border)] p-6 text-center relative z-10 backdrop-blur-md">
                  <p className="text-[10px] font-mono uppercase tracking-[0.1em] text-[var(--pt-text-muted)] leading-[1.6] px-4">
                    ¿NO TIENES CUENTA? PÍDELE A RECURSOS HUMANOS QUE HABILITE TU
                    ACCESO DESDE TU FICHA DE TRABAJADOR.
                  </p>
                </div>
              </motion.div>
            </div>
          </div>
        </main>

        {/* FOOTER INSTITUCIONAL */}
        <footer className="min-h-[40px] bg-white/90 backdrop-blur-xl border-t border-[var(--pt-border)] text-[var(--pt-text-muted)] px-4 sm:px-8 py-3 shrink-0 z-20 flex flex-wrap items-center justify-center sm:justify-between gap-x-6 gap-y-2 text-[10px] font-mono uppercase tracking-wide w-full text-center sm:text-left">
          <div className="flex items-center gap-2">
            <Layers size={14} className="text-[var(--pt-text-muted)]" /> OBRAPRO
            CHILE ERP
          </div>
          <div className="hidden sm:block">
            © 2026 OBRAPRO CHILE SPA. TODOS LOS DERECHOS RESERVADOS.
          </div>
          <div className="flex items-center gap-3">
            <Lock
              size={12}
              className="text-[var(--pt-text-muted)] mr-1 hidden sm:inline"
            />
            <Link
              href="#"
              className="hover:text-[var(--pt-text)] transition-colors"
            >
              POLÍTICA DE PRIVACIDAD
            </Link>
            <span className="w-px h-3 bg-[var(--pt-border)]"></span>
            <Link
              href="#"
              className="hover:text-[var(--pt-text)] transition-colors"
            >
              TÉRMINOS Y CONDICIONES
            </Link>
          </div>
        </footer>
      </div>
    </>
  );
}
