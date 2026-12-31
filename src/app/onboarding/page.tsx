"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import { ObraProLogo } from "@/components/ui/ObraProLogo";
import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { CuentaNoLeida } from "@/components/auth/CuentaNoLeida";
import { AvisoRutTomado } from "@/components/auth/AvisoRutTomado";
import { createWorkspaceAction } from "@/app/actions/onboardingActions";
import { planConfig, type Plan } from "@/types/billing";
import { planRecomendado } from "@/lib/domain/billing/planRecomendado";
import { esRutValido, formatearRut } from "@/lib/rut";
import { VERSION_TERMINOS } from "@/lib/legal/versionTerminos";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  HardHat,
  Building2,
  Briefcase,
} from "lucide-react";

const SPRING = {
  duration: 0.6,
  ease: [0.32, 0.72, 0, 1] as [number, number, number, number],
};

// Paso 1: Tipo de actor
type ActorType = "persona_natural" | "empresa" | null;
// Paso 2: Rol en la obra
type RolType = "disenio" | "ejecucion" | null;
// Paso 3: Volumen de proyectos
type VolumenType = "1-2" | "3-15" | "15+" | null;

/**
 * ⚠ CORREGIDO (sep-2026). Este wizard traía su propia tabla de precios, que era
 * la TERCERA del producto y no coincidía con ninguna de las otras dos: mostraba
 * "Constructora Pro — $49.990/mes" como plan recomendado cuando el checkout que
 * efectivamente cobra (Flow) cobra $29.990 por ese mismo plan. Es decir, el
 * precio que veía el cliente el día que se registraba no era el que se le iba a
 * cobrar al pagar.
 *
 * Ahora el wizard solo decide QUÉ plan recomendar; el nombre y el precio salen
 * de `CATALOGO_PLANES`, la misma fuente que la landing y el checkout.
 */
const COLOR_PLAN: Record<Plan, string> = {
  free: "bg-[var(--bg-base)] text-[var(--text-primary)]",
  estudio: "bg-[var(--bg-elevated)] text-[var(--text-primary)]",
  pro: "bg-[var(--bg-base)] text-[var(--text-primary)]",
  enterprise: "bg-[var(--bg-base)] text-[var(--text-primary)]",
};

const clp = (v: number) => formatCLPCanonical(v);

function OptionCard({
  children,
  selected,
  onClick,
}: {
  children: React.ReactNode;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-start gap-4 p-5 border-2 text-left transition-colors duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
        selected
          ? "border-[var(--text-primary)] bg-[var(--bg-surface)]"
          : "border-[var(--border-default)] hover:border-[var(--text-muted)]"
      }`}
    >
      <div
        className={`w-5 h-5 border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${selected ? "border-[var(--border-default)] bg-[var(--bg-base)]" : "border-[var(--border-default)]"}`}
      >
        {selected && (
          <Check
            size={10}
            className="text-[var(--text-primary)]"
            strokeWidth={3}
          />
        )}
      </div>
      <div className="flex-1">{children}</div>
    </button>
  );
}

export default function OnboardingPage() {
  const { user, sesion, loading: cargandoCuenta, fallaLecturaCuenta } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1); // 1, 2, 3, 4 (confirmar)
  const [actor, setActor] = useState<ActorType>(null);
  const [rol, setRol] = useState<RolType>(null);
  const [volumen, setVolumen] = useState<VolumenType>(null);
  const [nombreOrg, setNombreOrg] = useState("");
  const [rutEmpresa, setRutEmpresa] = useState("");
  const [aceptaLegal, setAceptaLegal] = useState(false);
  const [loading, setLoading] = useState(false);
  // El RUT ya lo tiene otra organización: se ofrece reclamarlo (ver AvisoRutTomado).
  const [rutTomado, setRutTomado] = useState(false);

  // Quien ya tiene empresa no vuelve a crear otra desde aquí: antes este
  // asistente se podía abrir por URL y dejaba a la persona en una empresa nueva y
  // vacía, fuera de la suya. Sin sesión, se va a ingresar (el botón no hacía nada).
  // Mientras se está creando (`loading`) no se interviene: la sesión aparece a
  // mitad del alta y no debe cortar el paso al pago.
  useEffect(() => {
    if (cargandoCuenta || fallaLecturaCuenta || loading) return;
    if (sesion?.organizationId) router.replace("/dashboard");
    else if (!user) router.replace("/login");
  }, [cargandoCuenta, fallaLecturaCuenta, loading, sesion?.organizationId, user, router]);

  const esEmpresa = actor === "empresa";
  const datosCompletos =
    !!nombreOrg.trim() && aceptaLegal && (!esEmpresa || esRutValido(rutEmpresa));

  const planKey = planRecomendado(actor, rol, volumen);
  const plan = planConfig(planKey);
  const planPrecio =
    plan.precioCLP === 0
      ? "Gratis para siempre"
      : plan.precioCLP < 0
        ? "A convenir"
        : `${clp(plan.precioCLP)}/mes + IVA`;

  const handleNext = () => {
    if (step === 1 && !actor) return;
    if (actor === "persona_natural") {
      setStep(4);
      return;
    } // skip steps 2 y 3
    if (step === 2 && !rol) return;
    if (step === 2 && rol === "disenio") {
      setStep(4);
      return;
    } // skip step 3
    if (step === 3 && !volumen) return;
    setStep((s) => s + 1);
  };

  const handleBack = () => {
    if (step === 4 && (actor === "persona_natural" || rol === "disenio")) {
      setStep(actor === "persona_natural" ? 1 : 2);
      return;
    }
    setStep((s) => Math.max(1, s - 1));
  };

  /**
   * `contratar`: abre el pago al terminar. Con `false` parte con la prueba gratis.
   * `reclamarRut`: crea la empresa aunque el RUT esté tomado y abre el reclamo.
   */
  const crear = async (contratar: boolean, reclamarRut = false) => {
    if (!nombreOrg.trim() || !user) return;
    if (esEmpresa && !esRutValido(rutEmpresa)) {
      toast.error("Revisa el RUT de la empresa: incluye el dígito verificador.");
      return;
    }
    if (!aceptaLegal) {
      toast.error("Debes aceptar los Términos y la Política de Privacidad.");
      return;
    }
    try {
      setLoading(true);
      const idToken = await user.getIdToken();

      // Una empresa se crea por la misma ruta que el registro con correo: RUT
      // validado y único en el servidor. Antes quien entraba con Google creaba
      // su empresa aquí sin RUT y sin el control de duplicados.
      let organizationId = "org_" + user.uid;
      if (esEmpresa) {
        const crearRes = await fetch("/api/org/crear", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            tipoCuenta: "empresa",
            nombre: nombreOrg.trim(),
            rut: rutEmpresa,
            aceptaTerminos: true,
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
          setRutTomado(true);
          setLoading(false);
          return;
        }
        if (crearData.rutEnRevision) {
          toast.info("Tu RUT quedó en revisión. Te escribiremos a tu correo para confirmarlo.");
        }
        if (!crearRes.ok || !crearData.organizationId) {
          throw new Error(crearData.error ?? "No se pudo crear la empresa.");
        }
        organizationId = crearData.organizationId;
      } else {
        await createWorkspaceAction(idToken, {
          nombreOrg,
          actor,
          rol,
          volumen,
          planKey,
          aceptaTerminos: true,
          versionTerminos: VERSION_TERMINOS,
        });
      }
      const res = await fetch("/api/auth/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, organizationId }),
      });
      if (!res.ok) throw new Error("No se pudo activar la organización.");
      const tokenConOrg = await user.getIdToken(true);

      // Plan pagado: la empresa ya existe (parte en el plan gratuito) y recién
      // ahí se abre el pago en Flow; el webhook de Flow activa el plan al
      // confirmarse. Si la pasarela falla, el usuario igual entra y puede pagar
      // desde Suscripción. Antes se intentaba cobrar con Stripe ANTES de crear
      // la empresa: sin claves de Stripe en producción, nadie podía terminar.
      if (contratar) {
        try {
          const pago = await fetch("/api/billing/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: tokenConOrg, plan: planKey }),
          });
          const data = (await pago.json()) as { redirectUrl?: string };
          if (pago.ok && data.redirectUrl) {
            window.location.assign(data.redirectUrl);
            return;
          }
        } catch {
          // cae al aviso de abajo
        }
        toast.error(
          "Tu espacio quedó creado, pero no se pudo abrir el pago. Puedes pagar desde Suscripción.",
        );
        window.location.href = "/dashboard/billing";
        return;
      }

      toast.success("¡Bienvenido a ObraPro!");
      window.location.href = "/dashboard";
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, "No se pudo crear tu espacio. Por favor reintenta."));
      setLoading(false);
    }
  };

  const handleCrear = (e: React.FormEvent) => {
    e.preventDefault();
    void crear(plan.precioCLP > 0);
  };

  if (fallaLecturaCuenta) return <CuentaNoLeida />;

  return (
    <div className="min-h-dvh bg-[var(--bg-base)] flex flex-col items-center justify-center px-4 py-16">

      {/* Logo */}
      <div className="mb-12 text-[var(--text-primary)]">
        <ObraProLogo variante="completo" alto={44} />
      </div>

      {/* Barra de progreso */}
      <div className="w-full max-w-[480px] mb-10">
        <div className="flex gap-1.5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className={`h-1 flex-1 transition-colors duration-500 ${step >= n ? "bg-[var(--text-primary)]" : "bg-[var(--border-default)]"}`}
            />
          ))}
        </div>
      </div>

      <div className="w-full max-w-[480px]">
        <AnimatePresence mode="wait">
          {/* ── PASO 1: Tipo de actor ── */}
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={SPRING}
              className="space-y-6"
            >
              <div className="mb-8">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2">
                  Paso 1 de 3
                </p>
                <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] mb-2">
                  ¿Cómo ejerces tu actividad?
                </h1>
                <p className="text-[var(--text-secondary)] text-sm font-medium">
                  Esto nos ayuda a configurar tu espacio de trabajo.
                </p>
              </div>
              <div className="space-y-3">
                <OptionCard
                  selected={actor === "persona_natural"}
                  onClick={() => setActor("persona_natural")}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[var(--bg-base)] flex items-center justify-center shrink-0">
                      <Briefcase
                        size={18}
                        className="text-[var(--text-secondary)]"
                        strokeWidth={1.5}
                      />
                    </div>
                    <div>
                      <p className="font-semibold text-[var(--text-primary)] text-[14px]">
                        Profesional independiente
                      </p>
                      <p className="text-[var(--text-secondary)] text-xs mt-0.5">
                        Trabajo con mi RUT personal, emito boletas de
                        honorarios. No tengo empresa constituida.
                      </p>
                    </div>
                  </div>
                </OptionCard>
                <OptionCard
                  selected={actor === "empresa"}
                  onClick={() => setActor("empresa")}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[var(--bg-base)] flex items-center justify-center shrink-0">
                      <Building2
                        size={18}
                        className="text-[var(--text-secondary)]"
                        strokeWidth={1.5}
                      />
                    </div>
                    <div>
                      <p className="font-semibold text-[var(--text-primary)] text-[14px]">
                        Empresa constituida
                      </p>
                      <p className="text-[var(--text-secondary)] text-xs mt-0.5">
                        Tengo una SpA, EIRL, Ltda. o SA con RUT de empresa.
                        Emito facturas electrónicas.
                      </p>
                    </div>
                  </div>
                </OptionCard>
              </div>
              <button
                onClick={handleNext}
                disabled={!actor}
                className="w-full py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-30 transition-opacity hover:opacity-90 mt-4"
              >
                Continuar <ArrowRight size={16} />
              </button>
            </motion.div>
          )}

          {/* ── PASO 2: Rol en la obra ── */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={SPRING}
              className="space-y-6"
            >
              <div className="mb-8">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2">
                  Paso 2 de 3
                </p>
                <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] mb-2">
                  ¿En qué etapas participas?
                </h1>
                <p className="text-[var(--text-secondary)] text-sm font-medium">
                  Con esto te recomendamos un plan. Puedes cambiarlo después.
                </p>
              </div>
              <div className="space-y-3">
                <OptionCard
                  selected={rol === "disenio"}
                  onClick={() => setRol("disenio")}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[var(--bg-base)] flex items-center justify-center shrink-0">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        className="text-[var(--text-secondary)]"
                      >
                        <path d="M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-[var(--text-primary)] text-[14px]">
                        Solo diseño y estudio técnico
                      </p>
                      <p className="text-[var(--text-secondary)] text-xs mt-0.5">
                        Elaboro proyectos, cubicaciones, memorias y
                        presupuestos. No ejecuto la obra.
                      </p>
                    </div>
                  </div>
                </OptionCard>
                <OptionCard
                  selected={rol === "ejecucion"}
                  onClick={() => setRol("ejecucion")}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[var(--bg-base)] flex items-center justify-center shrink-0">
                      <HardHat
                        size={18}
                        className="text-[var(--text-secondary)]"
                        strokeWidth={1.5}
                      />
                    </div>
                    <div>
                      <p className="font-semibold text-[var(--text-primary)] text-[14px]">
                        Ejecuto obras (constructora)
                      </p>
                      <p className="text-[var(--text-secondary)] text-xs mt-0.5">
                        Participo en licitaciones y construyo. Necesito control
                        de terreno, subcontratos y EDP.
                      </p>
                    </div>
                  </div>
                </OptionCard>
              </div>
              <div className="flex gap-3">
                <button
                  aria-label="Volver al paso anterior"
                  onClick={handleBack}
                  className="w-12 h-12 border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors"
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  onClick={handleNext}
                  disabled={!rol}
                  className="flex-1 py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-30 transition-opacity hover:opacity-90"
                >
                  Continuar <ArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── PASO 3: Volumen de proyectos ── */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={SPRING}
              className="space-y-6"
            >
              <div className="mb-8">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2">
                  Paso 3 de 3
                </p>
                <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] mb-2">
                  ¿Cuántas obras manejas por año?
                </h1>
                <p className="text-[var(--text-secondary)] text-sm font-medium">
                  Esto define la escala del plan ideal para ti.
                </p>
              </div>
              <div className="space-y-3">
                {[
                  {
                    v: "1-2" as VolumenType,
                    label: "1 a 2 proyectos",
                    desc: "Constructora pequeña o contratista especialista.",
                  },
                  {
                    v: "3-15" as VolumenType,
                    label: "3 a 15 proyectos",
                    desc: "Constructora PyME con equipo de obra y subcontratos.",
                  },
                  {
                    v: "15+" as VolumenType,
                    label: "Más de 15 proyectos",
                    desc: "Empresa con múltiples frentes y gerencias simultáneas.",
                  },
                ].map((opt) => (
                  <OptionCard
                    key={opt.v}
                    selected={volumen === opt.v}
                    onClick={() => setVolumen(opt.v)}
                  >
                    <p className="font-semibold text-[var(--text-primary)] text-[14px]">
                      {opt.label}
                    </p>
                    <p className="text-[var(--text-secondary)] text-xs mt-0.5">
                      {opt.desc}
                    </p>
                  </OptionCard>
                ))}
              </div>
              <div className="flex gap-3">
                <button
                  aria-label="Volver al paso anterior"
                  onClick={handleBack}
                  className="w-12 h-12 border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors"
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  onClick={handleNext}
                  disabled={!volumen}
                  className="flex-1 py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-30 transition-opacity hover:opacity-90"
                >
                  Ver mi plan recomendado <ArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── PASO 4: Confirmación + Nombre de organización ── */}
          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={SPRING}
              className="space-y-6"
            >
              <div className="mb-6">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2">
                  ¡Casi listo!
                </p>
                <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] mb-2">
                  Tu espacio de trabajo
                </h1>
              </div>

              {/* Plan sugerido */}
              <div
                className={`flex items-center justify-between p-5 ${COLOR_PLAN[plan.id]}`}
              >
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest opacity-60 mb-1">
                    Plan recomendado
                  </p>
                  <p className="text-xl font-semibold">{plan.nombre}</p>
                  <p className="text-sm opacity-70 mt-0.5">{planPrecio}</p>
                  {plan.precioCLP < 0 && (
                    <p className="mt-2 text-[12px] opacity-80">
                      Se cotiza con un ejecutivo. Tu espacio parte con el plan gratuito mientras tanto.
                    </p>
                  )}
                  {plan.precioCLP > 0 && (
                    <p className="text-[11px] font-bold uppercase tracking-widest opacity-80 mt-3 bg-[var(--bg-base)]/5 inline-block px-2 py-1 ">
                      Se paga mes a mes, sin cobro automático
                    </p>
                  )}
                </div>
                <div className="w-10 h-10 bg-[var(--bg-surface)]/10 flex items-center justify-center">
                  <Check size={20} strokeWidth={2.5} />
                </div>
              </div>

              {/* Nombre del workspace */}
              <form onSubmit={handleCrear} className="space-y-4">
                <div>
                  <label htmlFor="onboarding-campo-1" className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block">
                    {actor === "persona_natural"
                      ? "Tu nombre o marca personal"
                      : "Nombre de tu empresa"}
                  </label>
                  <input id="onboarding-campo-1"
                    type="text"
                    value={nombreOrg}
                    onChange={(e) => setNombreOrg(e.target.value)}
                    placeholder={
                      actor === "persona_natural"
                        ? "Ej: Juan Pérez Proyectos"
                        : "Ej: Constructora ABC SpA"
                    }
                    required
                    className="w-full h-[52px] bg-[var(--bg-surface)] border border-[var(--border-default)] px-4 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)] focus:ring-2 focus:ring-[var(--border-subtle)] transition-colors text-sm font-medium"
                  />
                </div>
                {esEmpresa && (
                  <div>
                    <label htmlFor="onboarding-rut" className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)] mb-2 block">
                      RUT de la empresa
                    </label>
                    <input
                      id="onboarding-rut"
                      type="text"
                      inputMode="text"
                      autoComplete="off"
                      value={rutEmpresa}
                      onChange={(e) => {
                        setRutEmpresa(formatearRut(e.target.value));
                        setRutTomado(false);
                      }}
                      placeholder="Ej: 76.543.210-3"
                      required
                      className="w-full h-[52px] bg-[var(--bg-surface)] border border-[var(--border-default)] px-4 font-mono text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--border-subtle)] transition-colors text-sm"
                    />
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Lo usamos para tus documentos y facturas. Cada RUT puede tener una sola empresa en ObraPro.
                    </p>
                  </div>
                )}
                <label htmlFor="onboarding-legal" className="flex items-start gap-3 text-[12px] text-[var(--text-secondary)]">
                  <input
                    id="onboarding-legal"
                    type="checkbox"
                    checked={aceptaLegal}
                    onChange={(e) => setAceptaLegal(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0"
                  />
                  <span>
                    Acepto los{" "}
                    <Link href="/legal/terminos" className="text-[var(--text-primary)] underline underline-offset-2">
                      Términos de Uso
                    </Link>{" "}
                    y la{" "}
                    <Link href="/legal/privacidad" className="text-[var(--text-primary)] underline underline-offset-2">
                      Política de Privacidad
                    </Link>
                    .
                  </span>
                </label>
                <p className="text-[12px] text-[var(--text-muted)]">
                  ¿Te invitaron a una empresa que ya usa ObraPro? Abre el enlace de tu invitación en vez de crear una nueva.
                </p>
                <div className="flex gap-3 pt-2">
                  <button
                    aria-label="Volver al paso anterior"
                    type="button"
                    onClick={handleBack}
                    className="w-12 h-12 border border-[var(--border-default)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !datosCompletos}
                    className="flex-1 py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-30 transition-opacity hover:opacity-90"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-current border-t-transparent animate-spin" />
                    ) : (
                      <>
                        {plan.precioCLP > 0 ? `Contratar plan ${plan.nombre}` : "Crear mi workspace"}{" "}
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </div>
                {rutTomado && esEmpresa && (
                  <AvisoRutTomado
                    rut={rutEmpresa}
                    cargando={loading}
                    onReclamar={() => void crear(false, true)}
                    onRevisar={() => setRutTomado(false)}
                    clasePrimaria="min-h-11 bg-[var(--text-primary)] px-4 text-sm font-medium text-[var(--bg-surface)] disabled:opacity-30"
                    claseSecundaria="min-h-11 border border-[var(--text-primary)] px-4 text-sm font-medium text-[var(--text-primary)] disabled:opacity-30"
                  />
                )}
                {plan.precioCLP > 0 && (
                  <button
                    type="button"
                    onClick={() => void crear(false)}
                    disabled={loading || !datosCompletos}
                    className="min-h-12 w-full border border-[var(--text-primary)] text-sm font-medium text-[var(--text-primary)] disabled:opacity-30"
                  >
                    {esEmpresa ? "Empezar gratis con la prueba completa y decidir después" : "Empezar gratis y decidir después"}
                  </button>
                )}
              </form>

            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
