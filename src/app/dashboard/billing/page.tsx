"use client";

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
} from "lucide-react";
import { toast, Toaster } from "sonner";

const PLAN_ICON: Record<Plan, React.ReactNode> = {
  free: <Zap size={20} />,
  estudio: <Crown size={20} />,
  pro: <Crown size={20} />,
  enterprise: <Building2 size={20} />,
};

const PLAN_COLOR: Record<Plan, string> = {
  free: "#64748B",
  estudio: "#0EA5E9",
  pro: "#2D6BE4",
  enterprise: "#7C3AED",
};

function BillingContent() {
  const { user } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const [sub, setSub] = useState<Partial<Suscripcion> | null>(null);
  const [cargando, setCargando] = useState(true);
  const [pagando, setPagando] = useState<Plan | null>(null);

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
      if (!res.ok || !data.redirectUrl) {
        throw new Error(data.error ?? "Error al iniciar el pago");
      }
      window.location.assign(data.redirectUrl);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al procesar el pago");
      setPagando(null);
    }
  }

  const planActual = (sub?.plan ?? "free") as Plan;
  const estadoActivo = sub?.estado === "active" || sub?.estado === "trialing";

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "transparent",
        padding: "32px 24px",
      }}
    >
      <Toaster richColors />

      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <h1
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: "var(--text-primary)",
              fontFamily: "var(--font-display)",
              marginBottom: 6,
            }}
          >
            Suscripción y Pagos
          </h1>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Gestiona tu plan ObraPro. Los pagos se procesan de forma segura a
            través de Flow (Webpay Plus / débito / prepago).
          </p>
        </div>

        {/* Estado actual */}
        {cargando ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "var(--text-muted)",
              marginBottom: 32,
            }}
          >
            <Loader2 size={16} className="animate-spin" />
            <span style={{ fontSize: 13 }}>
              Cargando estado de suscripción…
            </span>
          </div>
        ) : (
          <div
            style={{
              background: "var(--bg-surface)",
              border: `1.5px solid ${PLAN_COLOR[planActual]}33`,
              borderRadius: 12,
              padding: "16px 20px",
              marginBottom: 32,
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: `${PLAN_COLOR[planActual]}18`,
                color: PLAN_COLOR[planActual],
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {PLAN_ICON[planActual]}
            </div>
            <div style={{ flex: 1 }}>
              <p
                style={{
                  fontSize: 11,
                  color: "var(--text-muted)",
                  marginBottom: 2,
                }}
              >
                PLAN ACTUAL
              </p>
              <p
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                }}
              >
                {PLANES.find((p) => p.id === planActual)?.nombre ?? "Gratuito"}
              </p>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                color: estadoActivo ? "#16A34A" : "#D97706",
                background: estadoActivo ? "#16A34A18" : "#D9770618",
                padding: "4px 10px",
                borderRadius: 99,
              }}
            >
              {estadoActivo ? (
                <CheckCircle2 size={13} />
              ) : (
                <AlertTriangle size={13} />
              )}
              {estadoActivo
                ? "Activo"
                : sub?.estado === "past_due"
                  ? "Vencido"
                  : "Cancelado"}
            </div>
            {sub?.venceEn && planActual !== "free" && (
              <p style={{ fontSize: 11, color: "var(--text-muted)" }}>
                Vence: {new Date(sub.venceEn).toLocaleDateString("es-CL")}
              </p>
            )}
          </div>
        )}

        {/* Planes */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 16,
          }}
        >
          {PLANES.map((plan) => {
            const esActual = plan.id === planActual && estadoActivo;
            const esEnterprise = plan.id === "enterprise";

            return (
              <div
                key={plan.id}
                style={{
                  background: "var(--bg-surface)",
                  border: `1.5px solid ${esActual ? PLAN_COLOR[plan.id] : "var(--border-default)"}`,
                  borderRadius: 14,
                  padding: "24px 20px",
                  display: "flex",
                  flexDirection: "column",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {plan.id === "pro" && !esActual && (
                  <div
                    style={{
                      position: "absolute",
                      top: 12,
                      right: 12,
                      background: "#2D6BE4",
                      color: "#fff",
                      fontSize: 10,
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 99,
                      letterSpacing: "0.05em",
                    }}
                  >
                    RECOMENDADO
                  </div>
                )}

                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    background: `${PLAN_COLOR[plan.id]}15`,
                    color: PLAN_COLOR[plan.id],
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 14,
                  }}
                >
                  {PLAN_ICON[plan.id]}
                </div>

                <p
                  style={{
                    fontSize: 17,
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    marginBottom: 2,
                  }}
                >
                  {plan.nombre}
                </p>
                <p
                  style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    marginBottom: 16,
                  }}
                >
                  {plan.descripcion}
                </p>

                <p
                  style={{
                    fontSize: 28,
                    fontWeight: 800,
                    color: "var(--text-primary)",
                    marginBottom: 4,
                  }}
                >
                  {plan.precioCLP === 0
                    ? "Gratis"
                    : plan.precioCLP < 0
                      ? "A convenir"
                      : `$${plan.precioCLP.toLocaleString("es-CL")}`}
                  {plan.precioCLP > 0 && (
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 400,
                        color: "var(--text-muted)",
                      }}
                    >
                      {" "}
                      /mes
                    </span>
                  )}
                </p>

                <ul
                  style={{
                    listStyle: "none",
                    padding: 0,
                    margin: "16px 0 24px",
                    flex: 1,
                  }}
                >
                  {plan.features.map((f) => (
                    <li
                      key={f}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                        fontSize: 12,
                        color: "var(--text-secondary)",
                        marginBottom: 8,
                      }}
                    >
                      <CheckCircle2
                        size={13}
                        style={{
                          color: PLAN_COLOR[plan.id],
                          flexShrink: 0,
                          marginTop: 1,
                        }}
                      />
                      {f}
                    </li>
                  ))}
                </ul>

                {esActual ? (
                  <div
                    style={{
                      textAlign: "center",
                      fontSize: 12,
                      fontWeight: 600,
                      color: PLAN_COLOR[plan.id],
                      padding: "10px 0",
                      border: `1px solid ${PLAN_COLOR[plan.id]}33`,
                      borderRadius: 8,
                    }}
                  >
                    Plan actual
                  </div>
                ) : esEnterprise ? (
                  <a
                    href="mailto:contacto@obrapro.cl?subject=ObraPro Enterprise"
                    style={{
                      display: "block",
                      textAlign: "center",
                      fontSize: 12,
                      fontWeight: 600,
                      color: PLAN_COLOR["enterprise"],
                      padding: "10px 0",
                      border: `1px solid ${PLAN_COLOR["enterprise"]}33`,
                      borderRadius: 8,
                      textDecoration: "none",
                    }}
                  >
                    Contactar ventas
                  </a>
                ) : plan.precioCLP > 0 ? (
                  <button
                    onClick={() => void handleUpgrade(plan.id)}
                    disabled={pagando !== null}
                    style={{
                      background: PLAN_COLOR[plan.id],
                      color: "#fff",
                      border: "none",
                      borderRadius: 8,
                      padding: "11px 0",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: pagando !== null ? "not-allowed" : "pointer",
                      opacity: pagando !== null ? 0.7 : 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      width: "100%",
                    }}
                  >
                    {pagando === plan.id ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Redirigiendo a Flow…
                      </>
                    ) : (
                      "Suscribirse ahora"
                    )}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Nota legal */}
        <p
          style={{
            marginTop: 24,
            fontSize: 11,
            color: "var(--text-muted)",
            textAlign: "center",
            lineHeight: 1.6,
          }}
        >
          Al suscribirte aceptas nuestros{" "}
          <Link
            href="/legal/terminos"
            style={{ color: "var(--primary)", fontWeight: 500, textDecoration: "underline" }}
          >
            Términos de Servicio y Descargo de Responsabilidad Legal
          </Link>
          .
          <br />
          Los pagos se procesan a través de Flow S.A., empresa acreditada ante
          el Banco Central de Chile (Ley N° 20.950). ObraPro no almacena datos
          de tarjetas. Precios en CLP incluyen IVA 19%. Factura electrónica
          disponible al solicitar a{" "}
          <a
            href="mailto:facturacion@obrapro.cl"
            style={{ color: "var(--primary)" }}
          >
            facturacion@obrapro.cl
          </a>
          .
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
