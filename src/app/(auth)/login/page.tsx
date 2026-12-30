"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import React, { use, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { VERSION_TERMINOS } from "@/lib/legal/versionTerminos";
import { auth } from "@/lib/firebase";
import { orgPersonalId } from "@/types/organizacion";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Building,
  User as UserIcon,
} from "lucide-react";
import "@/app/landing.css";
import { validarRUT } from "@/lib/security/rut";
import { InputRut } from "@/components/ui/InputRut";
import {
  LARGO_MINIMO_CLAVE_PANEL,
  validarClavePanel,
} from "@/lib/auth/clavePanel";
import {
  MAX_INTENTOS,
  guardarEstadoIntentos,
  leerEstadoIntentos,
  registrarIntentoFallido,
  segundosRestantes,
} from "@/lib/auth/intentosLogin";
import { interpretarErrorGoogle } from "@/lib/auth/errorGoogle";
import { useRedireccionLogin } from "@/hooks/useRedireccionLogin";
import { asegurarCuentaDeAcceso, type RegistroPendiente } from "@/lib/auth/reanudarRegistro";
import { AvisoRutTomado } from "@/components/auth/AvisoRutTomado";

const PASSWORD_MIN_LENGTH = LARGO_MINIMO_CLAVE_PANEL;

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; callbackUrl?: string }>;
}) {
  // /login?tab=register abre directamente el registro (lo usan los botones de la landing).
  const { tab, callbackUrl } = use(searchParams);
  const {
    signInWithEmail,
    sincronizarSesionServidor,
    signInWithGoogle,
    signUpWithEmail,
    resetPassword,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<"login" | "register">(
    tab === "register" ? "register" : "login",
  );
  const [tipoCuenta, setTipoCuenta] = useState<"empresa" | "personal">(
    "empresa",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  // Cuenta ya creada cuyo alta de empresa falló (p. ej. RUT repetido): el reintento no la vuelve a crear.
  const registroPendienteRef = useRef<RegistroPendiente | null>(null);

  // Cuenta creada sin empresa: se queda aquí para corregir, no salta a /onboarding
  // (que dejaba crear la empresa sin RUT y tapaba el error).
  const [altaIncompleta, setAltaIncompleta] = useState(false);
  const orgCreadaRef = useRef<{ uid: string; id: string } | null>(null);
  // El RUT ya lo tiene otra organización: se ofrece reclamarlo (ver AvisoRutTomado).
  const [rutTomado, setRutTomado] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [empresa, setEmpresa] = useState("");
  const [rut, setRut] = useState("");
  const [regNombre, setRegNombre] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = useState("");
  const [aceptaLegal, setAceptaLegal] = useState(false);

  const [segundosBloqueo, setSegundosBloqueo] = useState(0);

  useRedireccionLogin({ loading: loading || altaIncompleta, callbackUrl });

  useEffect(() => {
    const estado = leerEstadoIntentos();
    if (estado.bloqueadoHasta > Date.now()) {
      setSegundosBloqueo(segundosRestantes(estado));
    } else if (estado.intentos >= MAX_INTENTOS) {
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
      toast.error(`Espera ${segundosBloqueo}s antes de intentar.`);
      return;
    }

    try {
      setLoading(true);
      const resultado = await signInWithEmail(email, password);
      guardarEstadoIntentos({ intentos: 0, bloqueadoHasta: 0 });
      if (!resultado.sesionServidor) {
        // Sin cookie no se navega: el proxy devolvería a /login y se produciría
        // un bucle. El usuario ya está autenticado en Firebase; reintentar aquí
        // solo vuelve a pedir la cookie (no la contraseña).
        toast.error(
          "No se pudo establecer la sesión segura. Espera unos segundos e inténtalo de nuevo.",
          { duration: 8000 },
        );
        return;
      }
      if (resultado.googleVinculado) {
        toast.success(
          "Listo: tu cuenta de Google quedó vinculada. La próxima vez entra directo con Google.",
        );
      } else if (resultado.googlePendiente) {
        toast.warning(
          "Entraste, pero no se pudo vincular Google. Vuelve a intentarlo desde aquí.",
        );
      } else {
        toast.success("¡Bienvenido de vuelta!");
      }
      window.location.replace("/dashboard");
    } catch (err: unknown) {
      const estado = registrarIntentoFallido(leerEstadoIntentos());
      guardarEstadoIntentos(estado);
      if (estado.bloqueadoHasta > 0) {
        const espera = segundosRestantes(estado);
        setSegundosBloqueo(espera);
        toast.error(`Demasiados intentos. Espera ${espera}s.`);
      } else {
        toast.error(
          mensajeErrorUsuario(err, "Correo o contraseña incorrectos."),
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    void registrar(false);
  };

  /** `reclamarRut`: crea la empresa aunque el RUT esté tomado y abre el reclamo. */
  const registrar = async (reclamarRut: boolean) => {
    if (!regEmail || !regPassword) {
      toast.error("Completa correo y contraseña");
      return;
    }
    // Antes toda cuenta nueva quedaba con el nombre «Admin»: en el equipo, las
    // invitaciones y la bitácora nadie sabía quién era quién.
    const nombrePersona = regNombre.trim();
    if (nombrePersona.length < 2) {
      toast.error("Escribe tu nombre");
      return;
    }
    if (tipoCuenta === "empresa" && (!empresa || !rut)) {
      toast.error("Faltan datos de empresa");
      return;
    }
    if (tipoCuenta === "empresa" && !validarRUT(rut)) {
      toast.error("RUT inválido");
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      toast.error("Contraseñas no coinciden");
      return;
    }
    if (!aceptaLegal) {
      toast.error("Debes aceptar los Términos y la Política de Privacidad.");
      return;
    }
    const clave = validarClavePanel(regPassword, {
      email: regEmail,
      rut: tipoCuenta === "empresa" ? rut : null,
    });
    if (!clave.ok) {
      toast.error(clave.error);
      return;
    }

    try {
      setLoading(true);
      await asegurarCuentaDeAcceso(registroPendienteRef, regEmail, regPassword, auth.currentUser?.email, () =>
        signUpWithEmail(regEmail, regPassword, nombrePersona));
      const currentUser = auth.currentUser;
      if (currentUser) {
        const orgId = orgPersonalId(currentUser.uid);
        // El RUT se valida y se guarda NORMALIZADO en el servidor, y su
        // unicidad se comprueba en una transacción (`/api/org/crear`). Antes
        // se escribía la organización directo desde el navegador, sin validar
        // el RUT en el servidor ni comprobar duplicados.
        const idToken = await currentUser.getIdToken();
        // Si la empresa ya se creó y falló el paso siguiente, no se crea otra
        // (el RUT saldría como repetido).
        let orgCreada =
          orgCreadaRef.current?.uid === currentUser.uid ? orgCreadaRef.current.id : null;
        if (!orgCreada) {
          const crearRes = await fetch("/api/org/crear", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              tipoCuenta,
              nombre:
                tipoCuenta === "empresa" ? empresa.trim() : nombrePersona,
              rut,
              // Queda registrado en el servidor qué versión aceptó y cuándo.
              aceptaTerminos: aceptaLegal,
              versionTerminos: VERSION_TERMINOS,
              ...(reclamarRut ? { reclamarRut: true } : {}),
            }),
          });
          const crearData = (await crearRes.json().catch(() => ({}))) as {
            error?: string;
            organizationId?: string;
            codigo?: string;
            rutEnRevision?: boolean;
          };
          if (crearRes.status === 409 && crearData.codigo === "RUT_DUPLICADO") {
            // La cuenta de acceso ya existe; falta solo la empresa. La persona
            // decide en el aviso si corrige el RUT o lo reclama.
            setRutTomado(true);
            return;
          }
          if (!crearRes.ok) {
            throw new Error(
              crearData.error ?? "No se pudo crear la organización.",
            );
          }
          orgCreada = crearData.organizationId ?? orgId;
          orgCreadaRef.current = { uid: currentUser.uid, id: orgCreada };
          setRutTomado(false);
          if (crearData.rutEnRevision) {
            toast.info("Tu RUT quedó en revisión. Te escribiremos a tu correo para confirmarlo.");
          }
        }
        const claimRes = await fetch("/api/auth/claims", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken, organizationId: orgCreada }),
        });
        if (!claimRes.ok) throw new Error("Error activando organización.");
        await currentUser.getIdToken(true);
        const sesionLista = await sincronizarSesionServidor();
        if (!sesionLista) {
          throw new Error(
            "La cuenta se creó, pero no se pudo establecer la sesión segura. Ingresa con tu correo.",
          );
        }
        toast.success("Cuenta creada con éxito");
        window.location.replace("/dashboard");
      }
    } catch (err: unknown) {
      if (registroPendienteRef.current) setAltaIncompleta(true);
      toast.error(
        mensajeErrorUsuario(err, "No se pudo crear la cuenta. Inténtalo de nuevo."),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error("Ingresa tu correo para recuperar la contraseña");
      return;
    }
    try {
      setLoading(true);
      await resetPassword(email);
      toast.success("Correo de recuperación enviado");
    } catch (err: unknown) {
      toast.error(
        mensajeErrorUsuario(
          err,
          "No se pudo enviar el correo de recuperación. Inténtalo de nuevo.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAltaIncompleta(false);
    try {
      setLoading(true);
      await signInWithGoogle();
    } catch (err: unknown) {
      const { email: emailGoogle, mensaje } = interpretarErrorGoogle(err);
      if (emailGoogle) {
        // El correo ya tiene contraseña: lo dejamos escrito para que el
        // usuario solo agregue la clave y se vincule Google automáticamente.
        setEmail(emailGoogle);
        setActiveTab("login");
      }
      if (mensaje) toast.error(mensaje, { duration: 10000 });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lp flex min-h-dvh w-full">
      {/* ── Panel de marca (solo escritorio): tinta, sin fotos ni degradados ── */}
      <aside
        className="lp-section--inverse hidden lg:flex lg:w-1/2 flex-col justify-between p-12"
        style={{ borderRight: "1px solid var(--lp-line)" }}
      >
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 text-[0.875rem] font-medium"
            style={{ color: "var(--lp-inverse-muted)" }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Volver al inicio
          </Link>
          <ThemeToggle size="sm" />
        </div>

        <div>
          <div
            className="flex items-center gap-2"
            style={{ color: "var(--lp-inverse-text)" }}
          >
            <ObraProLogo variante="completo" alto={56} />
            <span className="lp-dot" aria-hidden="true" />
          </div>
          <p className="lp-body mt-6 max-w-sm">
            El ERP para constructoras chilenas, de la cubicación al estado de
            pago.
          </p>
        </div>
      </aside>

      {/* ── Formulario ── */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-[24rem]">
          {/* Móvil: logo en el flujo normal (antes iba absoluto y se montaba sobre el título) */}
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <div
              className="flex items-center gap-2"
              style={{ color: "var(--lp-ink)" }}
            >
              <ObraProLogo variante="logotipo" alto={28} />
              <span className="lp-dot" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle size="sm" />
              <Link
                href="/"
                className="inline-flex min-h-11 items-center gap-1.5 text-[0.875rem] font-medium"
                style={{ color: "var(--lp-muted)" }}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Volver al inicio
              </Link>
            </div>
          </div>

          <div className="mb-6">
            <h1 className="lp-h2" style={{ fontSize: "1.75rem" }}>
              {activeTab === "login"
                ? "Ingresar a tu cuenta"
                : "Crear una cuenta"}
            </h1>
            <p className="lp-body mt-2">
              {activeTab === "login"
                ? "Ingresa tus credenciales para continuar."
                : "Comienza a gestionar tus obras hoy."}
            </p>
          </div>

          {/* Pestañas */}
          <div
            role="tablist"
            aria-label="Ingresar o registrarse"
            className="mb-6 grid grid-cols-2 rounded-full p-1"
            style={{ border: "1px solid var(--lp-line)" }}
          >
            {(["login", "register"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`tab-${t}`}
                aria-selected={activeTab === t}
                aria-controls={`panel-${t}`}
                onClick={() => setActiveTab(t)}
                className="min-h-11 rounded-full text-[0.9375rem] font-semibold"
                style={{
                  background:
                    activeTab === t ? "var(--lp-btn-bg)" : "transparent",
                  color:
                    activeTab === t ? "var(--lp-btn-text)" : "var(--lp-ink)",
                }}
              >
                {t === "login" ? "Ingresar" : "Registrarse"}
              </button>
            ))}
          </div>

          {activeTab === "login" && (
            <form
              onSubmit={handleLogin}
              method="post"
              id="panel-login"
              role="tabpanel"
              aria-labelledby="tab-login"
              className="flex flex-col gap-4"
            >
              <div>
                <label htmlFor="login-email" className="lp-field-label">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: "var(--lp-muted)" }}
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@empresa.cl"
                    className="lp-field lp-field--icon"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="login-password"
                    className="lp-field-label"
                    style={{ marginBottom: 0 }}
                  >
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    className="inline-flex min-h-11 items-center text-[0.8125rem] underline underline-offset-2"
                    style={{ color: "var(--lp-muted)" }}
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: "var(--lp-muted)" }}
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="lp-field lp-field--icon lp-field--eye"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center"
                    style={{ color: "var(--lp-muted)" }}
                  >
                    {showPassword ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {segundosBloqueo > 0 && (
                <p
                  role="alert"
                  className="lp-error-text"
                  style={{
                    borderLeft: "3px solid var(--lp-error)",
                    paddingLeft: "0.75rem",
                  }}
                >
                  Demasiados intentos. Espera {segundosBloqueo}s.
                </p>
              )}

              <button
                type="submit"
                disabled={loading || segundosBloqueo > 0}
                className="lp-btn lp-btn--primary mt-1 w-full"
              >
                {loading ? <Spinner /> : "Ingresar"}
              </button>
            </form>
          )}

          {activeTab === "register" && (
            <form
              onSubmit={handleRegister}
              method="post"
              id="panel-register"
              role="tabpanel"
              aria-labelledby="tab-register"
              className="flex flex-col gap-4"
            >
              <div
                className="grid grid-cols-2 gap-2"
                role="group"
                aria-label="Tipo de cuenta"
              >
                <button
                  type="button"
                  onClick={() => setTipoCuenta("empresa")}
                  aria-pressed={tipoCuenta === "empresa"}
                  className={`lp-btn ${tipoCuenta === "empresa" ? "lp-btn--primary" : "lp-btn--secondary"}`}
                >
                  <Building size={16} aria-hidden="true" /> Empresa
                </button>
                <button
                  type="button"
                  onClick={() => setTipoCuenta("personal")}
                  aria-pressed={tipoCuenta === "personal"}
                  className={`lp-btn ${tipoCuenta === "personal" ? "lp-btn--primary" : "lp-btn--secondary"}`}
                >
                  <UserIcon size={16} aria-hidden="true" /> Personal
                </button>
              </div>

              {tipoCuenta === "empresa" && (
                <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
                  <div>
                    <label htmlFor="reg-empresa" className="lp-field-label">
                      Razón social
                    </label>
                    <input
                      id="reg-empresa"
                      name="organization"
                      type="text"
                      autoComplete="organization"
                      required
                      value={empresa}
                      onChange={(e) => setEmpresa(e.target.value)}
                      placeholder="Constructora SpA"
                      className="lp-field"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-rut" className="lp-field-label">
                      RUT
                    </label>
                    <InputRut
                      id="reg-rut"
                      value={rut}
                      onChange={(valor) => {
                        setRut(valor);
                        setRutTomado(false);
                      }}
                      aria-label="RUT de la empresa"
                      className="lp-field"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="reg-nombre" className="lp-field-label">
                  Tu nombre
                </label>
                <input
                  id="reg-nombre"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={120}
                  value={regNombre}
                  onChange={(e) => setRegNombre(e.target.value)}
                  placeholder="Nombre y apellido"
                  className="lp-field"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="lp-field-label">
                  Correo administrador
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="admin@empresa.cl"
                  className="lp-field"
                />
              </div>

              {/* Una columna en móvil: dos de ~150 px dejaban la contraseña ilegible */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-password" className="lp-field-label">
                    Contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      name="new-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="lp-field lp-field--eye"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword
                          ? "Ocultar contraseñas"
                          : "Mostrar contraseñas"
                      }
                      aria-pressed={showPassword}
                      className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center"
                      style={{ color: "var(--lp-muted)" }}
                    >
                      {showPassword ? (
                        <EyeOff size={16} aria-hidden="true" />
                      ) : (
                        <Eye size={16} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="reg-password-confirm"
                    className="lp-field-label"
                  >
                    Confirmar
                  </label>
                  <input
                    id="reg-password-confirm"
                    name="confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={regPasswordConfirm}
                    onChange={(e) => setRegPasswordConfirm(e.target.value)}
                    placeholder="••••••••"
                    className="lp-field"
                  />
                </div>
              </div>
              <p
                className="text-[0.8125rem]"
                style={{ color: "var(--lp-muted)" }}
              >
                Mínimo {PASSWORD_MIN_LENGTH} caracteres, con una letra y un
                número.
              </p>

              <div className="flex items-start gap-3">
                <input
                  id="reg-legal"
                  type="checkbox"
                  required
                  checked={aceptaLegal}
                  onChange={(e) => setAceptaLegal(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0"
                  style={{ accentColor: "var(--lp-ink)" }}
                />
                <label
                  htmlFor="reg-legal"
                  className="text-[0.875rem] leading-snug"
                  style={{ color: "var(--lp-text)" }}
                >
                  Acepto los{" "}
                  <Link
                    href="/legal/terminos"
                    target="_blank"
                    className="underline underline-offset-2"
                  >
                    Términos legales
                  </Link>{" "}
                  y la{" "}
                  <Link
                    href="/legal/privacidad"
                    target="_blank"
                    className="underline underline-offset-2"
                  >
                    Política de Privacidad
                  </Link>
                  .
                </label>
              </div>

              {rutTomado && tipoCuenta === "empresa" && (
                <AvisoRutTomado
                  rut={rut}
                  cargando={loading}
                  onReclamar={() => void registrar(true)}
                  onRevisar={() => {
                    setRutTomado(false);
                    document.getElementById("reg-rut")?.focus();
                  }}
                />
              )}

              <button
                type="submit"
                disabled={loading}
                className="lp-btn lp-btn--primary mt-1 w-full"
              >
                {loading ? <Spinner /> : "Crear cuenta"}
              </button>
            </form>
          )}

          {/* Separador: el texto toma el mismo fondo que la página, sin franja */}
          <div
            className="my-6 flex items-center gap-3"
            role="separator"
            aria-label="o"
          >
            <span
              className="h-px flex-1"
              style={{ background: "var(--lp-line)" }}
            />
            <span
              className="text-[0.8125rem]"
              style={{ color: "var(--lp-muted)" }}
            >
              o continúa con
            </span>
            <span
              className="h-px flex-1"
              style={{ background: "var(--lp-line)" }}
            />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="lp-btn lp-btn--secondary w-full"
          >
            {/* “G” de una sola tinta: la identidad de ObraPro no lleva colores de terceros */}
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              fill="currentColor"
            >
              <path d="M23.7449 12.27C23.7449 11.48 23.6749 10.73 23.5549 10H12.2549V14.51H18.7249C18.4349 15.99 17.5849 17.24 16.3249 18.09V21.09H20.1849C22.4449 19.01 23.7449 15.92 23.7449 12.27Z" />
              <path d="M12.2549 24C15.4949 24 18.2049 22.92 20.1849 21.09L16.3249 18.09C15.2449 18.81 13.8749 19.25 12.2549 19.25C9.1249 19.25 6.4749 17.14 5.5249 14.29H1.54492V17.38C3.51492 21.3 7.5649 24 12.2549 24Z" />
              <path d="M5.5249 14.29C5.2749 13.57 5.1449 12.8 5.1449 12C5.1449 11.2 5.2749 10.43 5.5249 9.71V6.62H1.54492C0.72492 8.24 0.254902 10.06 0.254902 12C0.254902 13.94 0.72492 15.76 1.54492 17.38L5.5249 14.29Z" />
              <path d="M12.2549 4.75C14.0249 4.75 15.6049 5.36 16.8549 6.55L20.2749 3.13C18.2049 1.19 15.4949 0 12.2549 0C7.5649 0 3.51492 2.7 1.54492 6.62L5.5249 9.71C6.4749 6.86 9.1249 4.75 12.2549 4.75Z" />
            </svg>
            Continuar con Google
          </button>

          <div
            className="mt-6 flex flex-col items-start gap-1 pt-4"
            style={{ borderTop: "1px solid var(--lp-line)" }}
          >
            <Link
              href="/portal/login"
              className="inline-flex min-h-11 items-center text-[0.875rem] underline underline-offset-2"
              style={{ color: "var(--lp-muted)" }}
            >
              ¿Eres trabajador? Ve al Portal de Trabajadores
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

/** Indicador de carga de una sola tinta (hereda el color del botón). */
function Spinner() {
  return (
    <span
      role="status"
      aria-label="Cargando"
      className="inline-block h-4 w-4 animate-spin"
      style={{
        border: "2px solid currentColor",
        borderTopColor: "transparent",
        borderRadius: "50%",
      }}
    />
  );
}
