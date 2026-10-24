"use client";
import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";

import React, { Suspense, useEffect, useState } from "react";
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
  X,
  CreditCard,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { toast, Toaster } from "sonner";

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
  onClose,
  onConfirm,
}: {
  plan: Plan;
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
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{
        background: tinte("var(--ink)", 75),
        backdropFilter: "blur(6px)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl shadow-2xl"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-5 sm:px-7 py-5"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: tinte("var(--status-error)", 8),
                color: "var(--status-error)",
              }}
            >
              <XCircle size={18} aria-hidden />
            </div>
            <div className="min-w-0 break-words">
              <p
                className="text-[14px] font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Cancelar plan {planNombre}
              </p>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Esto no puede deshacerse fácilmente
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="h-9 w-9 shrink-0 flex items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-subtle)]"
            style={{ color: "var(--text-muted)" }}
          >
            <X size={16} aria-hidden />
          </button>
        </div>

        {/* Step 1: Retención */}
        {step === "retention" && (
          <div className="p-5 sm:p-7 space-y-6">
            {/* Pitch de retención */}
            <div
              className="rounded-2xl p-4 space-y-2"
              style={{
                background: "var(--bg-base)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <p
                className="text-[12px] font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Antes de irse, considera lo que perderás:
              </p>
              <ul className="space-y-1.5">
                {(planConfig?.features ?? []).map((f) => (
                  <li
                    key={f}
                    className="flex items-center gap-2 text-[12px]"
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
                className="text-[11px] mt-2"
                style={{ color: "var(--text-muted)" }}
              >
                Al cancelar, tu plan baja a <strong>Gratuito</strong> (1
                proyecto, sin IA, sin PDF).
              </p>
            </div>

            {/* Razones */}
            <div className="space-y-2">
              <p
                className="text-[12px] font-semibold mb-3"
                style={{ color: "var(--text-primary)" }}
              >
                ¿Por qué deseas cancelar?
              </p>
              <div className="space-y-2">
                {CANCEL_REASONS.map((r) => (
                  <label
                    key={r.id}
                    className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all"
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
                      className="text-[13px]"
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
                rows={2}
                className="w-full text-[12px] rounded-xl px-3 py-2.5 outline-none resize-none mt-2 transition-colors"
                style={{
                  background: "var(--bg-base)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            {/* Acciones */}
            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={{
                  background: "var(--bg-base)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                Mantener mi plan
              </button>
              <button
                onClick={() => setStep("confirm")}
                disabled={!canProceedToConfirm}
                className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: canProceedToConfirm
                    ? "var(--status-error)"
                    : tinte("var(--status-error)", 25),
                  color: "var(--bg-surface)",
                }}
              >
                Continuar con la cancelación
              </button>
            </div>

            {/* Soporte */}
            <p
              className="text-center text-[11px]"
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
          <div className="p-5 sm:p-7 space-y-5">
            <div
              className="rounded-2xl p-4"
              style={{
                background: tinte("var(--status-error)", 3),
                border: `1px solid ${tinte("var(--status-error)", 25)}`,
              }}
            >
              <div className="flex items-start gap-3">
                <AlertTriangle
                  size={16}
                  style={{
                    color: "var(--status-error)",
                    flexShrink: 0,
                    marginTop: 1,
                  }}
                  aria-hidden
                />
                <div
                  className="text-[12px] space-y-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <p
                    className="font-semibold"
                    style={{ color: "var(--status-error)" }}
                  >
                    Esta acción bajará tu cuenta a plan Gratuito.
                  </p>
                  <p>
                    Perderás acceso inmediato a todas las funciones premium. No
                    hay reembolso proporcional.
                  </p>
                  <p>
                    Tus proyectos y datos se conservarán, pero solo podrás
                    editar 1 proyecto activo.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p
                className="text-[13px] font-medium"
                style={{ color: "var(--text-primary)" }}
              >
                Escribe{" "}
                <span
                  className="font-bold px-1.5 py-0.5 rounded-md"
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
                className="w-full px-4 py-3 rounded-xl text-[13px] outline-none transition-all font-mono"
                style={{
                  background: "var(--bg-base)",
                  border: `1px solid ${canConfirmCancel ? "var(--status-error)" : "var(--border-subtle)"}`,
                  color: "var(--text-primary)",
                }}
                autoFocus
              />
              {confirmInput && !canConfirmCancel && (
                <p
                  className="text-[11px]"
                  style={{ color: "var(--status-error)" }}
                >
                  El texto no coincide. Escribe exactamente: {planNombre}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                onClick={() => setStep("retention")}
                className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                style={{
                  background: "var(--bg-base)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                ← Volver
              </button>
              <button
                onClick={() => void handleCancel()}
                disabled={!canConfirmCancel || processing}
                className="flex-1 py-2.5 rounded-xl text-[13px] font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: canConfirmCancel
                    ? "var(--status-error)"
                    : tinte("var(--status-error)", 25),
                  color: "var(--bg-surface)",
                }}
              >
                {processing ? (
                  <>
                    <Loader2 size={14} className="animate-spin" aria-hidden />
                    Cancelando…
                  </>
                ) : (
                  "Cancelar suscripción definitivamente"
                )}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Procesando */}
        {step === "processing" && (
          <div className="p-8 sm:p-12 flex flex-col items-center justify-center gap-4 text-center">
            <Loader2
              size={32}
              className="animate-spin"
              style={{ color: "var(--primary)" }}
              aria-hidden
            />
            <p
              className="text-[14px] font-medium"
              style={{ color: "var(--text-primary)" }}
            >
              Procesando cancelación…
            </p>
            <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
              Bajando a plan Gratuito. Esto tomará unos segundos.
            </p>
          </div>
        )}
      </div>
    </div>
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
        <div className="flex items-center gap-3">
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
            className="text-[13px] font-semibold"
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
          className="px-6 pb-5 space-y-3"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <p
            className="text-[12px] pt-4"
            style={{ color: "var(--text-secondary)" }}
          >
            Nuestro equipo está disponible para ayudarte a sacar el máximo
            provecho de ObraPro.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href="mailto:soporte@obrapro.cl"
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-semibold transition-all hover:opacity-80"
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
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-semibold transition-all hover:opacity-80"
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
  const [sub, setSub] = useState<Partial<Suscripcion> | null>(null);
  const [cargando, setCargando] = useState(true);
  const [pagando, setPagando] = useState<Plan | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Manejar retorno desde Flow
  useEffect(() => {
    const status = params.get("status");
    if (status === "pendiente") {
      toast.info("Pago en proceso. Te avisaremos cuando se confirme.", {
        duration: 6000,
      });
      router.replace("/dashboard/billing");
    } else if (status === "error") {
      toast.error("El pago no fue completado. Puedes intentarlo nuevamente.");
      router.replace("/dashboard/billing");
    }
  }, [params, router]);

  // Cargar estado de suscripción
  useEffect(() => {
    if (!user) return;
    async function cargarEstado() {
      try {
        const idToken = await user!.getIdToken();
        const res = await fetch("/api/billing/status", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        const data = (await res.json()) as Partial<Suscripcion>;
        setSub(data);
      } catch {
        setSub({ plan: "free", estado: "active" });
      } finally {
        setCargando(false);
      }
    }
    void cargarEstado();
  }, [user]);

  async function handleUpgrade(planId: Plan) {
    if (!user) return;
    setPagando(planId);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, plan: planId }),
      });
      const data = (await res.json()) as {
        redirectUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.redirectUrl)
        throw new Error(data.error ?? "Error al iniciar el pago");
      window.location.assign(data.redirectUrl);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al procesar el pago");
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
      // Actualizar estado local inmediatamente (optimistic)
      setSub((prev) => ({ ...prev, plan: "free", estado: "cancelled" }));
      setShowCancelModal(false);
      toast.success(
        "Suscripción cancelada. Tu cuenta ha bajado al plan Gratuito.",
        {
          duration: 8000,
          description: "Tus datos y proyectos están seguros.",
        },
      );
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "No pudimos cancelar la suscripción",
      );
      throw e; // Re-lanza para que el modal vuelva al paso de retención
    }
  }

  const planActual = (sub?.plan ?? "free") as Plan;
  const estadoActivo = sub?.estado === "active" || sub?.estado === "trialing";
  const puedeCancel = planActual !== "free" && estadoActivo;

  return (
    <div className="w-full p-4 @md:p-6 @3xl:p-8">
      <Toaster richColors position="top-right" />

      {/* Cancel Modal */}
      {showCancelModal && (
        <CancelModal
          plan={planActual}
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

        {/* ── Estado actual ── */}
        {cargando ? (
          <div
            className="flex items-center gap-2 mb-8"
            style={{ color: "var(--text-muted)" }}
          >
            <Loader2 size={16} className="animate-spin" aria-hidden />
            <span className="text-[13px]">Cargando estado de suscripción…</span>
          </div>
        ) : (
          <div
            className="flex flex-wrap items-center gap-4 p-5 rounded-2xl mb-8"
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
                className="text-[11px] font-mono uppercase tracking-wider mb-0.5"
                style={{ color: "var(--text-muted)" }}
              >
                Plan Actual
              </p>
              <p
                className="text-[17px] font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {PLANES.find((p) => p.id === planActual)?.nombre ?? "Gratuito"}
              </p>
              {sub?.venceEn && planActual !== "free" && (
                <p
                  className="text-[11px] mt-0.5"
                  style={{ color: "var(--text-muted)" }}
                >
                  Próximo cobro:{" "}
                  {formatFechaConOpciones(new Date(sub.venceEn), {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {/* Badge estado */}
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold"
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
                {estadoActivo
                  ? "Activo"
                  : sub?.estado === "past_due"
                    ? "Vencido"
                    : "Cancelado"}
              </div>

              {/* Botón cancelar — solo si plan activo y no free */}
              {puedeCancel && (
                <button
                  onClick={() => setShowCancelModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all hover:opacity-80"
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
            const esActual = plan.id === planActual && estadoActivo;
            const esEnterprise = plan.id === "enterprise";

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
                  padding: "24px 20px",
                }}
              >
                {/* Badge recomendado */}
                {plan.id === "pro" && !esActual && (
                  <div
                    className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full tracking-wide"
                    style={{
                      background: "var(--primary)",
                      color: "var(--bg-surface)",
                    }}
                  >
                    RECOMENDADO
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
                  className="text-[17px] font-bold mb-1"
                  style={{ color: "var(--text-primary)" }}
                >
                  {plan.nombre}
                </p>
                <p
                  className="text-[11px] mb-4"
                  style={{ color: "var(--text-muted)" }}
                >
                  {plan.descripcion}
                </p>

                {/* Precio */}
                <p
                  className="text-[28px] font-extrabold mb-4 tabular-nums"
                  style={{ color: "var(--text-primary)" }}
                >
                  {plan.precioCLP === 0
                    ? "Gratis"
                    : plan.precioCLP < 0
                      ? "A convenir"
                      : `${formatCLPCanonical(plan.precioCLP)}`}
                  {plan.precioCLP > 0 && (
                    <span
                      className="text-[13px] font-normal ml-1"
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
                      className="flex items-start gap-2 text-[12px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <CheckCircle2
                        size={13}
                        style={{
                          color: PLAN_COLOR[plan.id],
                          flexShrink: 0,
                          marginTop: 1,
                        }}
                        aria-hidden
                      />
                      {f}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                {esActual ? (
                  <div
                    className="text-center text-[12px] font-semibold py-2.5 rounded-xl"
                    style={{
                      color: PLAN_COLOR[plan.id],
                      background: tinte(PLAN_COLOR[plan.id], 7),
                      border: `1px solid ${tinte(PLAN_COLOR[plan.id], 19)}`,
                    }}
                  >
                    ✓ Plan actual
                  </div>
                ) : esEnterprise ? (
                  <a
                    href="mailto:contacto@obrapro.cl?subject=ObraPro Enterprise"
                    className="block text-center py-2.5 rounded-xl text-[12px] font-semibold transition-all hover:opacity-80 no-underline"
                    style={{
                      color: PLAN_COLOR["enterprise"],
                      background: tinte(PLAN_COLOR["enterprise"], 7),
                      border: `1px solid ${tinte(PLAN_COLOR["enterprise"], 19)}`,
                    }}
                  >
                    Contactar ventas →
                  </a>
                ) : plan.precioCLP > 0 ? (
                  <button
                    onClick={() => void handleUpgrade(plan.id)}
                    disabled={pagando !== null}
                    className="w-full py-2.5 rounded-xl text-[13px] font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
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
                        Suscribirse ahora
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
          className="mt-6 text-[11px] text-center leading-relaxed"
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
