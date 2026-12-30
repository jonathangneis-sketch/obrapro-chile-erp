"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { limitesDeSuscripcion, type Plan, type PlanLimits } from "@/types/billing";

interface SubscriptionState {
  /**
   * Plan EFECTIVO de la organización (el que el servidor aplica hoy). Mientras
   * no se conoce (`planConocido === false`) vale "free" solo para satisfacer el
   * tipo: NO debe usarse para dibujar candados ni ofrecer pagar.
   */
  plan: Plan;
  /** true cuando el servidor ya respondió con el plan. */
  planConocido: boolean;
  /** true si la última carga falló. El plan queda desconocido (no se asume "free"). */
  error: boolean;
  loading: boolean;
  /** true solo cuando el plan es conocido Y distinto de gratuito. */
  isPro: boolean;
  limits: PlanLimits;
  canUseIA: boolean;
  canExportPdf: boolean;
  maxProyectos: number;
  /**
   * Prueba gratis (30-dic-2026). `fase` es la que decide el servidor
   * (`resolverVigencia`): "prueba" mientras dura y "prueba_terminada" después.
   */
  fase: string | null;
  diasParaVencer: number | null;
  venceEn: string | null;
  /** Vuelve a pedir el estado (botón "Reintentar"). */
  reintentar: () => void;
}

/** Esperas (ms) de los reintentos automáticos tras una falla de carga. */
const ESPERAS_REINTENTO_MS = [2_000, 6_000];

/**
 * Resuelve el plan activo de la organización (vía /api/billing/status) y expone
 * los gates de features para la UI. El enforcement REAL vive server-side; este
 * hook es para UX (mostrar candados, prompts de upgrade, deshabilitar acciones).
 *
 * COB-12: ante una falla de carga (red caída, 5xx, token vencido) ya NO degrada
 * en silencio a "free": un cliente que paga veía "Sin IA / plan Pro requerido"
 * durante una caída momentánea. Ahora expone `error` y `planConocido: false`,
 * reintenta solo (2 veces con espera) y conserva el último plan conocido si ya
 * lo tenía. Los consumidores deben tratar "desconocido" como "no dibujar
 * candado" y avisar con un botón de reintento.
 *
 * COB-11: usa `planEfectivo` (lo que aplica el servidor, con gracia y
 * cancelación al vencer) y no el `plan` contratado del documento.
 */
export function useSubscription(): SubscriptionState {
  const { user } = useAuth();
  const [plan, setPlan] = useState<Plan>("free");
  const [ofertaPlanes, setOfertaPlanes] = useState<string | undefined>(undefined);
  const [vigencia, setVigencia] = useState<{
    fase: string | null;
    diasParaVencer: number | null;
    venceEn: string | null;
  }>({ fase: null, diasParaVencer: null, venceEn: null });
  const [planConocido, setPlanConocido] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [intento, setIntento] = useState(0);

  const reintentar = useCallback(() => {
    setLoading(true);
    setIntento((n) => n + 1);
  }, []);

  useEffect(() => {
    let activo = true;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      if (!user || user.isAnonymous) {
        if (activo) setLoading(false);
        return;
      }
      for (let n = 0; activo; n++) {
        try {
          const idToken = await user.getIdToken();
          const res = await fetch("/api/billing/status", {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (!res.ok) throw new Error(`status ${res.status}`);
          const json = (await res.json()) as {
            plan?: Plan;
            planEfectivo?: Plan;
            claimsActualizados?: boolean;
            ofertaPlanes?: string;
            fase?: string;
            diasParaVencer?: number | null;
            venceEn?: string | null;
          };
          if (!activo) return;
          setPlan((json.planEfectivo ?? json.plan ?? "free") as Plan);
          setOfertaPlanes(json.ofertaPlanes);
          setVigencia({
            fase: typeof json.fase === "string" ? json.fase : null,
            diasParaVencer: typeof json.diasParaVencer === "number" ? json.diasParaVencer : null,
            venceEn: typeof json.venceEn === "string" ? json.venceEn : null,
          });
          setPlanConocido(true);
          setError(false);
          setLoading(false);
          // El servidor re-estampó el plan en el token: se refresca para que
          // las reglas de Firestore vean el plan contratado sin re-login.
          if (json.claimsActualizados) {
            await user.getIdToken(true).catch(() => undefined);
          }
          return;
        } catch {
          if (!activo) return;
          const espera = ESPERAS_REINTENTO_MS[n];
          if (espera === undefined) {
            // Se agotaron los reintentos: plan desconocido, no "free".
            setError(true);
            setLoading(false);
            return;
          }
          await new Promise<void>((resolver) => {
            temporizador = setTimeout(resolver, espera);
          });
        }
      }
    })();
    return () => {
      activo = false;
      if (temporizador) clearTimeout(temporizador);
    };
  }, [user, intento]);

  // Un `pro` contratado antes del tope de 5 obras conserva proyectos ilimitados.
  const limits = limitesDeSuscripcion(plan, ofertaPlanes);
  return {
    plan,
    planConocido,
    error,
    loading,
    isPro: planConocido && plan !== "free",
    limits,
    canUseIA: planConocido && limits.ia,
    canExportPdf: planConocido && limits.pdfExport,
    maxProyectos: limits.maxProyectos,
    fase: vigencia.fase,
    diasParaVencer: vigencia.diasParaVencer,
    venceEn: vigencia.venceEn,
    reintentar,
  };
}
