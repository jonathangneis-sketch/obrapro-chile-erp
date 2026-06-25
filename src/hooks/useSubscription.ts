"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { planLimits, type Plan, type PlanLimits } from "@/types/billing";

interface SubscriptionState {
  plan: Plan;
  loading: boolean;
  isPro: boolean;
  limits: PlanLimits;
  canUseIA: boolean;
  canExportPdf: boolean;
  maxProyectos: number;
}

/**
 * Resuelve el plan activo de la organización (vía /api/billing/status) y expone
 * los gates de features para la UI. El enforcement REAL vive server-side; este
 * hook es para UX (mostrar candados, prompts de upgrade, deshabilitar acciones).
 */
export function useSubscription(): SubscriptionState {
  const { user } = useAuth();
  const [plan, setPlan] = useState<Plan>("free");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let activo = true;
    (async () => {
      if (!user || user.isAnonymous) {
        if (activo) setLoading(false);
        return;
      }
      try {
        const idToken = await user.getIdToken();
        const res = await fetch("/api/billing/status", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok && activo) {
          const json = (await res.json()) as { plan?: Plan };
          setPlan((json.plan as Plan) ?? "free");
        }
      } catch {
        /* degradar a free silenciosamente */
      } finally {
        if (activo) setLoading(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [user]);

  const limits = planLimits(plan);
  return {
    plan,
    loading,
    isPro: plan !== "free",
    limits,
    canUseIA: limits.ia,
    canExportPdf: limits.pdfExport,
    maxProyectos: limits.maxProyectos,
  };
}
