"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { PLANES } from "@/types/billing";
import type { Suscripcion, Plan } from "@/types/billing";
import {
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Zap,
  Building2,
  Crown,
  XCircle,
  ArrowRight,
  ShieldCheck,
  LifeBuoy,
  ChevronDown,
  ChevronUp,
  CreditCard,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { CODIGO_BAJA_DE_PLAN, esBajaDePlan, mensajeBajaDePlan } from "@/lib/billing/bajaDePlan";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { toast } from "sonner";

/** Respuesta de /api/billing/status: la suscripción más lo que decide el servidor hoy. */
type EstadoFacturacion = Partial<Suscripcion> & {
  /** Plan que el servidor aplica hoy (gracia y cancelación al vencer incluidas). */
  planEfectivo?: Plan;
  /** Fase de vigencia que decide el servidor (vigente, en_gracia, vencida...). */
  fase?: string;
  enGracia?: boolean;
  graciaHasta?: string | null;
  diasGracia?: number;
  cancelaAlVencer?: boolean;
  /** Hay una orden de pago pendiente reciente: no ofrecer pagar de nuevo. */
  pagoEnCurso?: boolean;
  /** Días enteros hasta `venceEn` (negativo si ya venció). */
  diasParaVencer?: number | null;
};

/** Desde cuántos días antes del vencimiento se ofrece "Renovar" (COB-05: pagar por adelantado no pierde días). */
const DIAS_PARA_OFRECER_RENOVAR = 7;

const formatearFecha = (iso: string) =>
  formatFechaConOpciones(new Date(iso), { day: "numeric", month: "long", year: "numeric" });

// ── Paleta por plan ────────────────────────────────────────────────────────────
const PLAN_ICON: Record<Plan, React.ReactNode> = {
  free: <Zap size={20} aria-hidden />,
  estudio: <Crown size={20} aria-hidden />,
  pro: <Crown size={20} aria-hidden />,
  enterprise: <Building2 size={20} aria-hidden />,
};
const PLAN_COLOR: Record<Plan, string> = {
  free: "var(--text-muted)",
  estudio: "var(--status-info)",
  pro: "var(--primary)",
  enterprise: "var(--accent)",
};
/** Versión translúcida de un color del sistema (reemplaza los sufijos alfa en hex). */
const tinte = (color: string, pct: number) =>
  `color-mix(in srgb, ${color} ${pct}%, transparent)`;

// ── Razones de cancelación (patrón Google/Stripe) ─────────────────────────────
const CANCEL_REASONS = [
  { id: "too_expensive", label: "Es demasiado costoso para mi empresa" },
  { id: "missing_features", label: "Le falta una funcionalidad que necesito" },
  { id: "switching", label: "Me cambio a otra plataforma" },
  { id: "temporary", label: "Es una pausa temporal, volveré" },
  { id: "project_ended", label: "La obra o proyecto finalizó" },
  { id: "other", label: "Otro motivo" },
];

// ── Modal de Cancelación ───────────────────────────────────────────────────────
function CancelModal({
  plan,
  venceEn,
  onClose,
  onConfirm,
}: {
  plan: Plan;
  /** Fin de lo ya pagado (ISO): hasta ahí se mantiene el plan. */
  venceEn?: string;
  onClose: () => void;
  onConfirm: (reason: string, comment: string) => Promise<void>;
}) {
  const planConfig = PLANES.find((p) => p.id === plan);
  const planNombre = planConfig?.nombre ?? plan;

  const [step, setStep] = useState<"retention" | "confirm" | "processing">(
    "retention",
  );
  const [selectedReason, setSelectedReason] = useState<string>("");
  const [comment, setComment] = useState("");
  const [confirmInput, setConfirmInput] = useState("");
  const [processing, setProcessing] = useState(false);

  const canProceedToConfirm = !!selectedReason;
  const canConfirmCancel =
    confirmInput.trim().toLowerCase() === planNombre.toLowerCase();

  async function handleCancel() {
    if (!canConfirmCancel) return;
    setStep("processing");
    setProcessing(true);
    try {
      await onConfirm(selectedReason, comment);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <B2BModal
      abierto={true}
      onCerrar={onClose}
      titulo={`Cancelar plan ${planNombre}`}
      descripcion="Podrás volver a contratar cuando quieras"
      icono={XCircle}
      tamano="md"
      pie={
        step === "retention" ? (
          <>
            <B2BButton type="button" variant="outline" onClick={onClose}>
              Mantener mi plan
            </B2BButton>
            <B2BButton
              type="button"
              variant="peligro"
              onClick={() => setStep("confirm")}
              disabled={!canProceedToConfirm}
            >
              Continuar con la cancelación
            </B2BButton>
          </>
        ) : step === "confirm" ? (
          <>
            <B2BButton
              type="button"
              variant="outline"
              onClick={() => setStep("retention")}
            >
              ← Volver
            </B2BButton>
            <B2BButton
              type="button"
              variant="peligro"
              onClick={() => void handleCancel()}
              disabled={!canConfirmCancel}
              cargando={processing}
            >
              {processing ? "Cancelando…" : "Cancelar suscripción"}
            </B2BButton>
          </>
        ) : undefined
      }
    >
      {/* Step 1: Retención */}
      {step === "retention" && (
        <div className="space-y-6">
          {/* Pitch de retención */}
          <div
            className="p-4 space-y-2"
            style={{
              background: "var(--bg-base)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <p
              className="text-caption font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Antes de irse, considera lo que perderás:
            </p>
            <ul className="space-y-2">
              {(planConfig?.features ?? []).map((f) => (
                <li
                  key={f}
                  className="flex items-center gap-2 text-caption"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <CheckCircle2
                    size={12}
                    style={{ color: PLAN_COLOR[plan], flexShrink: 0 }}
                    aria-hidden
                  />
                  {f}
                </li>
              ))}
            </ul>
            <p
              className="text-caption mt-2"
              style={{ color: "var(--text-muted)" }}
            >
              {venceEn ? (
                <>
                  Tu plan sigue activo hasta el{" "}
                  <strong>{formatearFecha(venceEn)}</strong>; después baja a{" "}
                  <strong>Gratuito</strong> (1 proyecto, sin IA, sin PDF).
                </>
              ) : (
                <>
                  Al cancelar, tu plan baja a <strong>Gratuito</strong> (1
                  proyecto, sin IA, sin PDF).
                </>
              )}
            </p>
          </div>

          {/* Razones */}
          <div className="space-y-2">
            <p
              className="text-caption font-semibold mb-4"
              style={{ color: "var(--text-primary)" }}
            >
              ¿Por qué deseas cancelar?
            </p>
            <div className="space-y-2">
              {CANCEL_REASONS.map((r) => (
                <label
                  key={r.id}
                  className="flex items-center gap-4 p-4 cursor-pointer transition-colors"
                  style={{
                    background:
                      selectedReason === r.id
                        ? tinte("var(--status-error)", 6)
                        : "var(--bg-base)",
                    border: `1px solid ${selectedReason === r.id ? "var(--status-error)" : "var(--border-subtle)"}`,
                  }}
                >
                  <input
                    type="radio"
                    name="cancel_reason"
                    value={r.id}
                    checked={selectedReason === r.id}
                    onChange={() => setSelectedReason(r.id)}
                    className="accent-[var(--status-error)]"
                  />
                  <span
                    className="text-caption"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {r.label}
                  </span>
                </label>
              ))}
            </div>

            {/* Comentario libre */}
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Comentario adicional (opcional)…"
              maxLength={2000}
              aria-label="Comentario adicional sobre la cancelación (opcional)"
              rows={2}
              className="w-full text-caption px-4 py-2 outline-none foco-visible resize-none mt-2 transition-colors"
              style={{
                background: "var(--bg-base)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          {/* Soporte */}
          <p
            className="text-center text-caption"
            style={{ color: "var(--text-muted)" }}
          >
            ¿Tienes un problema?{" "}
            <a
              href="mailto:soporte@obrapro.cl"
              className="underline"
              style={{ color: "var(--primary)" }}
            >
              Escríbenos y lo resolvemos
            </a>
          </p>
        </div>
      )}

      {/* Step 2: Confirmación explícita */}
      {step === "confirm" && (
        <div className="space-y-6">
          <div
            className="p-4"
            style={{
              background: tinte("var(--status-error)", 3),
              border: `1px solid ${tinte("var(--status-error)", 25)}`,
            }}
          >
            <div className="flex items-start gap-4">
              <AlertTriangle
                size={16}
                style={{
                  color: "var(--status-error)",
                  flexShrink: 0,
                  marginTop: 1.0,
                }}
                aria-hidden
              />
              <div
                className="text-caption space-y-2"
                style={{ color: "var(--text-secondary)" }}
              >
                <p
                  className="font-semibold"
                  style={{ color: "var(--status-error)" }}
                >
                  {venceEn
                    ? "Tu cuenta bajará a plan Gratuito al terminar el período pagado."
                    : "Esta acción bajará tu cuenta a plan Gratuito."}
                </p>
                <p>
                  {venceEn
                    ? `Mantienes todas las funciones de tu plan hasta el ${formatearFecha(venceEn)}. No hay reembolso proporcional y no se hará ningún cobro automático.`
                    : "Perderás acceso a las funciones premium. No hay reembolso proporcional."}
                </p>
                <p>
                  Tus proyectos y datos se conservan siempre. En el plan
                  Gratuito podrás verlos y exportarlos, pero no crear
                  proyectos por encima del límite del plan.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p
              className="text-caption font-medium"
              style={{ color: "var(--text-primary)" }}
            >
              Escribe{" "}
              <span
                className="font-bold px-2 py-0.5"
                style={{
                  background: "var(--bg-base)",
                  color: PLAN_COLOR[plan],
                }}
              >
                {planNombre}
              </span>{" "}
              para confirmar:
            </p>
            <input
              type="text"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={`Escribe "${planNombre}" aquí…`}
              aria-label={`Escribe el nombre del plan ${planNombre} para confirmar la cancelación`}
              className="w-full px-4 py-4 text-caption outline-none foco-visible transition-colors font-mono"
              style={{
                background: "var(--bg-base)",
                border: `1px solid ${canConfirmCancel ? "var(--status-error)" : "var(--border-subtle)"}`,
                color: "var(--text-primary)",
              }}
              autoFocus
            />
            {confirmInput && !canConfirmCancel && (
              <p
                className="text-caption"
                style={{ color: "var(--status-error)" }}
              >
                El texto no coincide. Escribe exactamente: {planNombre}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Procesando */}
      {step === "processing" && (
        <div className="py-8 flex flex-col items-center justify-center gap-4 text-center">
          <Loader2
            size={32}
            className="animate-spin"
            style={{ color: "var(--primary)" }}
            aria-hidden
          />
          <p
            className="text-cuerpo font-medium"
            style={{ color: "var(--text-primary)" }}
          >
            Procesando cancelación…
          </p>
          <p className="text-caption" style={{ color: "var(--text-muted)" }}>
            Registrando tu cancelación. Esto tomará unos segundos.
          </p>
        </div>
      )}
    </B2BModal>
  );
}

// ── Panel de beneficios de soporte ────────────────────────────────────────────
function SupportCallout() {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="mt-8 rounded-2xl overflow-hidden"
      style={{
        border: "1px solid var(--border-subtle)",
        background: "var(--bg-surface)",
      }}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-6 py-4 transition-colors hover:bg-[var(--bg-subtle)]"
      >
        <div className="flex items-center gap-4">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{
              background: tinte("var(--primary)", 8),
              color: "var(--primary)",
            }}
          >
            <LifeBuoy size={16} aria-hidden />
          </div>
          <span
            className="text-caption font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            ¿Necesitas ayuda antes de decidir?
          </span>
        </div>
        {open ? (
          <ChevronUp
            size={16}
            style={{ color: "var(--text-muted)" }}
            aria-hidden
          />
        ) : (
          <ChevronDown
            size={16}
            style={{ color: "var(--text-muted)" }}
            aria-hidden
          />
        )}
      </button>
      {open && (
        <div
          className="px-6 pb-6 space-y-4"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <p
            className="text-caption pt-4"
            style={{ color: "var(--text-secondary)" }}
          >
            Nuestro equipo está disponible para ayudarte a sacar el máximo
            provecho de ObraPro.
          </p>
          <div className="flex flex-wrap gap-4">
            <a
              href="mailto:soporte@obrapro.cl"
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-caption font-semibold transition-opacity hover:opacity-80"
              style={{
                background: tinte("var(--primary)", 8),
                color: "var(--primary)",
                border: `1px solid ${tinte("var(--primary)", 19)}`,
              }}
            >
              Escribir a soporte
              <ArrowRight size={13} aria-hidden />
            </a>
            <a
              href="https://docs.obrapro.cl"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-caption font-semibold transition-opacity hover:opacity-80"
              style={{
                background: "var(--bg-base)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              Ver documentación
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

// ── BillingContent (main) ─────────────────────────────────────────────────────
function BillingContent() {
  const { user } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const [sub, setSub] = useState<EstadoFacturacion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [reintento, setReintento] = useState(0);
  const [pagando, setPagando] = useState<Plan | null>(null);
  /** Plan más barato que el usuario tocó y espera confirmación (baja de plan). */
  const [bajaPendiente, setBajaPendiente] = useState<Plan | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  /**
   * Volvimos de Flow (`/api/billing/retorno` redirige con ?status=ok|pendiente)
   * y todavía hay que confirmar el pago (COB-07). `retorno` recuerda qué dijo
   * el servidor al volver; `confirmando` es true hasta confirmar o agotar el tiempo.
   */
  const [retorno] = useState<string | null>(() => {
    const st = params.get("status");
    return st === "ok" || st === "pendiente" ? st : null;
  });
  const [confirmando, setConfirmando] = useState(retorno !== null);

  const pedirEstado = useCallback(async (): Promise<EstadoFacturacion> => {
    const idToken = await user!.getIdToken();
    const res = await fetch("/api/billing/status", {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return (await res.json()) as EstadoFacturacion;
  }, [user]);

  // Limpia la URL tras volver de Flow (el estado ya quedó en `retorno`).
  useEffect(() => {
    const status = params.get("status");
    if (!status) return;
    if (status === "error") {
      toast.error("El pago no fue completado. Puedes intentarlo nuevamente.");
    }
    router.replace("/dashboard/billing");
  }, [params, router]);

  // Confirmación del pago: consulta /api/billing/status cada 3 s hasta 60 s.
  //  · retorno "ok": el servidor ya confirmó con Flow; basta ver el plan activo.
  //  · retorno "pendiente": Flow aún no lo da por pagado; se espera a que el plan
  //    pase de gratuito a pagado (o que `venceEn` cambie, si es una renovación) o
  //    a que desaparezca la orden pendiente (pago no completado).
  useEffect(() => {
    if (!confirmando || !user) return;
    let vigente = true;
    const INTERVALO_MS = 3_000;
    const MAX_INTENTOS = 20;
    (async () => {
      let base: EstadoFacturacion | null = null;
      for (let n = 0; n < MAX_INTENTOS && vigente; n++) {
        try {
          const data = await pedirEstado();
          if (!vigente) return;
          base ??= data;
          setSub(data);
          setErrorCarga(false);
          const activo = data.planEfectivo !== undefined && data.planEfectivo !== "free";
          const cambio = base.planEfectivo === "free" || data.venceEn !== base.venceEn;
          if (activo && (retorno === "ok" || cambio)) {
            toast.success("Pago confirmado. Tu plan está activo.");
            await user.getIdToken(true).catch(() => undefined);
            setConfirmando(false);
            return;
          }
          if (retorno === "pendiente" && n >= 1 && !data.pagoEnCurso) {
            // Ya no hay un pago pendiente y no se activó nada: no se completó.
            toast.error("No encontramos un pago confirmado. Puedes intentarlo nuevamente.");
            setConfirmando(false);
            return;
          }
        } catch {
          /* se reintenta en el siguiente ciclo */
        }
        await new Promise((r) => setTimeout(r, INTERVALO_MS));
      }
      if (vigente) {
        toast.info(
          "Aún no recibimos la confirmación del pago. No pagues de nuevo: si en unos minutos no se activa tu plan, escríbenos a soporte@obrapro.cl.",
          { duration: 10000 },
        );
        setConfirmando(false);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [confirmando, user, pedirEstado, retorno]);

  // Cargar estado de suscripción. Si falla NO se supone plan «Gratuito»: un
  // cliente que paga vería botones de contratar y podría pagar dos veces.
  useEffect(() => {
    if (!user) return;
    let vigente = true;
    async function cargarEstado() {
      setCargando(true);
      setErrorCarga(false);
      try {
        const data = await pedirEstado();
        if (vigente) setSub(data);
      } catch {
        if (vigente) {
          setSub(null);
          setErrorCarga(true);
        }
      } finally {
        if (vigente) setCargando(false);
      }
    }
    void cargarEstado();
    return () => {
      vigente = false;
    };
  }, [user, reintento, pedirEstado]);

  async function handleUpgrade(planId: Plan, confirmarBajaDePlan = false) {
    if (!user) return;
    setPagando(planId);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          plan: planId,
          ...(confirmarBajaDePlan ? { confirmarBajaDePlan: true } : {}),
        }),
      });
      const data = (await res.json()) as {
        redirectUrl?: string;
        error?: string;
        codigo?: string;
      };
      // El servidor detectó una baja de plan que la pantalla no mostró (datos
      // viejos): se pide la confirmación en vez de mostrar un error.
      if (res.status === 409 && data.codigo === CODIGO_BAJA_DE_PLAN) {
        setPagando(null);
        setBajaPendiente(planId);
        return;
      }
      if (!res.ok || !data.redirectUrl)
        throw new Error(data.error ?? "Error al iniciar el pago");
      window.location.assign(data.redirectUrl);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "Error al procesar el pago"));
      setPagando(null);
    }
  }

  async function handleCancelConfirmed(reason: string, comment: string) {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, reason, comment }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error ?? "Error al cancelar la suscripción");
      }
      const data = (await res.json()) as { cancelaAlVencer?: boolean; venceEn?: string };
      // Actualizar estado local inmediatamente (optimistic)
      if (data.cancelaAlVencer) {
        setSub((prev) => ({ ...prev, cancelaAlVencer: true }));
      } else {
        setSub((prev) => ({ ...prev, plan: "free", planEfectivo: "free", estado: "cancelled" }));
      }
      setShowCancelModal(false);
      toast.success(
        data.cancelaAlVencer && data.venceEn
          ? `Suscripción cancelada. Tu plan sigue activo hasta el ${formatearFecha(data.venceEn)}.`
          : "Suscripción cancelada. Tu cuenta ha bajado al plan Gratuito.",
        {
          duration: 8000,
          description: "Tus datos y proyectos están seguros.",
        },
      );
    } catch (e) {
      toast.error(
        mensajeErrorUsuario(e, "No pudimos cancelar la suscripción"),
      );
      throw e; // Re-lanza para que el modal vuelva al paso de retención
    }
  }

  // Solo se ofrece contratar cuando se sabe cuál es el plan vigente y no hay un
  // pago en curso (evita pagar dos veces).
  const planConocido = sub !== null && !errorCarga;
  const planActual = (sub?.plan ?? "free") as Plan;
  const planEfectivo = (sub?.planEfectivo ?? sub?.plan ?? "free") as Plan;
  const cancelaAlVencer = Boolean(sub?.cancelaAlVencer);
  const enGracia = Boolean(sub?.enGracia);
  // Prueba gratis (30-dic-2026): no hay nada pagado que cancelar ni renovar;
  // se ofrece contratar cualquier plan.
  const enPrueba = sub?.fase === "prueba";
  const pruebaTerminada = sub?.fase === "prueba_terminada";
  // Pagada y al día: estado activo, o en gracia (el plan aún rige).
  const estadoActivo = planEfectivo !== "free";
  const vencida = planActual !== "free" && planEfectivo === "free";
  const puedeCancel = estadoActivo && !cancelaAlVencer && !enGracia && !enPrueba;
  const puedeRenovar =
    estadoActivo &&
    !enPrueba &&
    (enGracia ||
      cancelaAlVencer ||
      (typeof sub?.diasParaVencer === "number" && sub.diasParaVencer <= DIAS_PARA_OFRECER_RENOVAR));
  const bloqueaPago = pagando !== null || confirmando || Boolean(sub?.pagoEnCurso);

  return (
    <div className="w-full p-4 @md:p-6 @3xl:p-8">

      {/* Confirmación de baja de plan: pierde módulos ya pagados, sin reembolso */}
      <B2BConfirmModal
        abierto={bajaPendiente !== null}
        onCerrar={() => setBajaPendiente(null)}
        onConfirmar={() => {
          const destino = bajaPendiente;
          setBajaPendiente(null);
          if (destino) void handleUpgrade(destino, true);
        }}
        titulo={`Cambiar a plan ${PLANES.find((p) => p.id === bajaPendiente)?.nombre ?? ""}`.trim()}
        mensaje={mensajeBajaDePlan(sub?.venceEn ? formatearFecha(sub.venceEn) : null)}
        textoConfirmar="Cambiar de plan"
        textoCancelar="Mantener mi plan"
      />

      {/* Cancel Modal */}
      {showCancelModal && (
        <CancelModal
          plan={planActual}
          venceEn={sub?.venceEn}
          onClose={() => setShowCancelModal(false)}
          onConfirm={handleCancelConfirmed}
        />
      )}

      <div className="mx-auto w-full max-w-[900px]">
        {/* ── Header ── */}
        <EncabezadoPagina
          seccion="Cuenta"
          icono={CreditCard}
          titulo="Suscripción y pagos"
          descripcion="Gestiona tu plan ObraPro. Los pagos se procesan de forma segura a través de Flow (Webpay Plus / débito / prepago)."
        />

        {confirmando && (
          <B2BPanel role="status" relleno="normal" className="mb-6 flex items-center gap-4">
            <Loader2 size={18} className="animate-spin" aria-hidden style={{ color: "var(--primary)" }} />
            <p className="text-caption" style={{ color: "var(--text-primary)" }}>
              Estamos confirmando tu pago con Flow. <strong>No pagues de nuevo:</strong> puede tardar
              hasta un minuto.
            </p>
          </B2BPanel>
        )}
        {!confirmando && sub?.pagoEnCurso && (
          <B2BPanel role="status" relleno="normal" className="mb-6">
            <p className="text-caption" style={{ color: "var(--text-primary)" }}>
              Tienes un pago en curso. Mientras no se confirme no mostramos opciones de pago, para
              que no pagues dos veces. Si lo abandonaste, espera unos 30 minutos o escribe a
              soporte@obrapro.cl.
            </p>
          </B2BPanel>
        )}

        {/* ── Estado actual ── */}
        {cargando ? (
          <div
            className="flex items-center gap-2 mb-8"
            style={{ color: "var(--text-muted)" }}
          >
            <Loader2 size={16} className="animate-spin" aria-hidden />
            <span className="text-caption">Cargando estado de suscripción…</span>
          </div>
        ) : errorCarga ? (
          <B2BPanel
            role="alert"
            relleno="normal"
            className="mb-8 flex flex-wrap items-center gap-4 !border-[var(--status-error)]"
          >
            <AlertTriangle
              size={20}
              aria-hidden
              style={{ color: "var(--status-error)", flexShrink: 0 }}
            />
            <div className="min-w-[200px] flex-1">
              <p
                className="text-cuerpo font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                No pudimos cargar el estado de tu suscripción
              </p>
              <p
                className="mt-2 text-caption"
                style={{ color: "var(--text-secondary)" }}
              >
                Mientras no sepamos tu plan actual no mostramos opciones de
                pago, para evitar que pagues dos veces. Reintenta en unos
                segundos.
              </p>
            </div>
            <B2BButton onClick={() => setReintento((n) => n + 1)}>
              Reintentar
            </B2BButton>
          </B2BPanel>
        ) : (
          <div
            className="flex flex-wrap items-center gap-4 p-6 rounded-2xl mb-8"
            style={{
              background: "var(--bg-surface)",
              border: `1.5px solid ${tinte(PLAN_COLOR[planActual], 20)}`,
            }}
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{
                background: tinte(PLAN_COLOR[planActual], 9),
                color: PLAN_COLOR[planActual],
              }}
            >
              {PLAN_ICON[planActual]}
            </div>
            <div className="flex-1 min-w-[150px]">
              <p
                className="text-caption font-mono uppercase tracking-wider mb-2"
                style={{ color: "var(--text-muted)" }}
              >
                Plan Actual
              </p>
              <p
                className="text-cuerpo font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {PLANES.find((p) => p.id === planActual)?.nombre ?? "Gratuito"}
              </p>
              {sub?.venceEn && planActual !== "free" && (
                <p
                  className="text-caption mt-2"
                  style={{ color: "var(--text-muted)" }}
                >
                  {enPrueba
                    ? `Prueba gratis hasta el ${formatearFecha(sub.venceEn)}. Contrata un plan antes de esa fecha para seguir operando RR.HH., Finanzas y Abastecimiento.`
                    : pruebaTerminada
                      ? `Tu prueba gratis terminó el ${formatearFecha(sub.venceEn)}. Tus datos siguen guardados; contrata un plan para volver a operar los módulos.`
                      : enGracia
                    ? `Venció el ${formatearFecha(sub.venceEn)}. Renueva${sub.graciaHasta ? ` antes del ${formatearFecha(sub.graciaHasta)}` : " pronto"} para no perder el plan.`
                    : vencida
                      ? `Venció el ${formatearFecha(sub.venceEn)}. Tu cuenta está en plan Gratuito; renueva para recuperar las funciones.`
                      : cancelaAlVencer
                        ? `Cancelado: tu plan sigue activo hasta el ${formatearFecha(sub.venceEn)}.`
                        : `Vigente hasta el ${formatearFecha(sub.venceEn)}. El pago es mensual y se renueva manualmente.`}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {/* Badge estado */}
              <div
                className="flex items-center gap-2 px-4 py-2 rounded-full text-caption font-semibold"
                style={{
                  color: estadoActivo
                    ? "var(--status-success)"
                    : "var(--status-warning)",
                  background: estadoActivo
                    ? tinte("var(--status-success)", 9)
                    : tinte("var(--status-warning)", 9),
                }}
              >
                {estadoActivo ? (
                  <ShieldCheck size={12} aria-hidden />
                ) : (
                  <AlertTriangle size={12} aria-hidden />
                )}
                {enPrueba
                  ? "Prueba gratis"
                  : pruebaTerminada
                    ? "Prueba terminada"
                    : enGracia
                  ? "En gracia"
                  : cancelaAlVencer && estadoActivo
                    ? "Cancelado al vencer"
                    : estadoActivo
                      ? "Activo"
                      : vencida && sub?.estado === "past_due"
                        ? "Vencido"
                        : planActual === "free"
                          ? "Gratuito"
                          : "Cancelado"}
              </div>

              {/* Botón cancelar — solo si plan activo y no free */}
              {puedeCancel && (
                <button
                  onClick={() => setShowCancelModal(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-caption font-semibold transition-opacity hover:opacity-80"
                  style={{
                    background: tinte("var(--status-error)", 7),
                    color: "var(--status-error)",
                    border: `1px solid ${tinte("var(--status-error)", 19)}`,
                  }}
                >
                  <XCircle size={12} aria-hidden />
                  Cancelar plan
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Grid de planes ── */}
        <div
          className="grid gap-4"
          style={{
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(240px, 100%), 1fr))",
          }}
        >
          {PLANES.map((plan) => {
            // En prueba gratis el plan "actual" no está contratado: se ofrece pagarlo.
            const esActual =
              planConocido && plan.id === planEfectivo && estadoActivo && !enPrueba;
            const esEnterprise = plan.id === "enterprise";
            // Plan más barato con el actual vigente: se pide confirmación.
            const esBaja = planConocido && esBajaDePlan(planEfectivo, sub?.fase, plan.id);

            return (
              <div
                key={plan.id}
                className="flex flex-col rounded-2xl overflow-hidden relative"
                style={{
                  background: "var(--bg-surface)",
                  border: `1.5px solid ${esActual ? PLAN_COLOR[plan.id] : "var(--border-default)"}`,
                  boxShadow: esActual
                    ? `0 0 0 3px ${tinte(PLAN_COLOR[plan.id], 9)}`
                    : "none",
                  padding: "24px 24px",
                }}
              >
                {/* Badge recomendado */}
                {plan.id === "pro" && !esActual && (
                  <div
                    className="absolute top-3 right-3 text-caption font-bold px-2 py-0.5 rounded-full tracking-wide"
                    style={{
                      background: "var(--primary)",
                      color: "var(--bg-surface)",
                    }}
                  >
                    Recomendado
                  </div>
                )}

                {/* Ícono */}
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center mb-4"
                  style={{
                    background: tinte(PLAN_COLOR[plan.id], 8),
                    color: PLAN_COLOR[plan.id],
                  }}
                >
                  {PLAN_ICON[plan.id]}
                </div>

                {/* Nombre y descripción */}
                <p
                  className="text-cuerpo font-bold mb-2"
                  style={{ color: "var(--text-primary)" }}
                >
                  {plan.nombre}
                </p>
                <p
                  className="text-caption mb-4"
                  style={{ color: "var(--text-muted)" }}
                >
                  {plan.descripcion}
                </p>

                {/* Precio */}
                <p
                  className="text-titulo font-extrabold mb-4 tabular-nums"
                  style={{ color: "var(--text-primary)" }}
                >
                  {plan.precioCLP === 0
                    ? "Gratis"
                    : plan.precioCLP < 0
                      ? "A convenir"
                      : `${formatCLPCanonical(plan.precioCLP)}`}
                  {plan.precioCLP > 0 && (
                    <span
                      className="text-caption font-normal ml-1"
                      style={{ color: "var(--text-muted)" }}
                    >
                      /mes
                    </span>
                  )}
                </p>

                {/* Features */}
                <ul className="flex-1 space-y-2 mb-6">
                  {plan.features.map((f) => (
                    <li
                      key={f}
                      className="flex items-start gap-2 text-caption"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <CheckCircle2
                        size={13}
                        style={{
                          color: PLAN_COLOR[plan.id],
                          flexShrink: 0,
                          marginTop: 1.0,
                        }}
                        aria-hidden
                      />
                      {f}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                {esActual ? (
                  <>
                    <div
                      className="text-center text-caption font-semibold py-2 rounded-xl"
                      style={{
                        color: PLAN_COLOR[plan.id],
                        background: tinte(PLAN_COLOR[plan.id], 7),
                        border: `1px solid ${tinte(PLAN_COLOR[plan.id], 19)}`,
                      }}
                    >
                      ✓ Plan actual
                    </div>
                    {puedeRenovar && (
                      <B2BButton
                        className="mt-2 w-full"
                        onClick={() => void handleUpgrade(plan.id)}
                        disabled={bloqueaPago}
                        cargando={pagando === plan.id}
                        icon={ArrowRight}
                      >
                        {pagando === plan.id ? "Redirigiendo…" : "Renovar un mes más"}
                      </B2BButton>
                    )}
                  </>
                ) : esEnterprise ? (
                  <a
                    href="mailto:contacto@obrapro.cl?subject=ObraPro Enterprise"
                    className="block text-center py-2 rounded-xl text-caption font-semibold transition-opacity hover:opacity-80 no-underline"
                    style={{
                      color: PLAN_COLOR["enterprise"],
                      background: tinte(PLAN_COLOR["enterprise"], 7),
                      border: `1px solid ${tinte(PLAN_COLOR["enterprise"], 19)}`,
                    }}
                  >
                    Contactar ventas →
                  </a>
                ) : plan.precioCLP > 0 && planConocido ? (
                  <button
                    onClick={() =>
                      esBaja ? setBajaPendiente(plan.id) : void handleUpgrade(plan.id)
                    }
                    disabled={bloqueaPago}
                    className="w-full py-2 rounded-xl text-caption font-semibold transition-opacity flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                    style={{
                      background: PLAN_COLOR[plan.id],
                      color: "var(--bg-surface)",
                    }}
                  >
                    {pagando === plan.id ? (
                      <>
                        <Loader2
                          size={14}
                          className="animate-spin"
                          aria-hidden
                        />
                        Redirigiendo…
                      </>
                    ) : (
                      <>
                        {esBaja ? "Cambiar a este plan" : "Suscribirse ahora"}
                        <ArrowRight size={13} aria-hidden />
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* ── Soporte colapsable ── */}
        <SupportCallout />

        {/* ── Nota legal ── */}
        <p
          className="mt-6 text-caption text-center leading-relaxed"
          style={{ color: "var(--text-muted)" }}
        >
          Al suscribirte aceptas nuestros{" "}
          <Link
            href="/legal/terminos"
            className="underline"
            style={{ color: "var(--primary)" }}
          >
            Términos de Servicio
          </Link>
          . Los pagos se procesan a través de Flow S.A. (Ley N° 20.950). ObraPro
          no almacena datos de tarjetas. Precios en CLP incluyen IVA 19%.{" "}
          {/* TODO(dueño, COB-17): decidir si el precio es NETO o BRUTO. Este texto dice
              "incluyen IVA 19%", pero src/app/onboarding/page.tsx muestra "$X/mes + IVA" y
              el checkout cobra el precio del catálogo tal cual. No se cambió ninguno. */}
          <a
            href="mailto:facturacion@obrapro.cl"
            style={{ color: "var(--primary)" }}
          >
            facturacion@obrapro.cl
          </a>
        </p>
      </div>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense>
      <BillingContent />
    </Suspense>
  );
}
