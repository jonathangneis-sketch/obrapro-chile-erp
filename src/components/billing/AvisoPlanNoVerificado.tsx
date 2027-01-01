"use client";

import { AlertTriangle } from "lucide-react";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";

/**
 * Aviso cuando no se pudo cargar el plan de la organización (COB-12). Mientras
 * tanto no se dibuja ningún candado ni se ofrece pagar; el servidor sigue
 * aplicando el plan real en cada acción. No dibuja nada si la carga fue bien.
 */
export function AvisoPlanNoVerificado() {
  const { error, reintentar } = usePlanCompartido();
  if (!error) return null;
  return (
    <B2BPanel
      role="alert"
      relleno="normal"
      className="mb-4 flex flex-wrap items-center gap-4 !border-[var(--status-warning)]"
    >
      <AlertTriangle size={16} aria-hidden style={{ color: "var(--status-warning)" }} />
      <p className="min-w-[200px] flex-1 text-caption text-[var(--text-secondary)]">
        No pudimos verificar tu plan. No se bloqueó ninguna función por este motivo; si una acción
        no está incluida en tu plan, te lo avisaremos al usarla.
      </p>
      {reintentar && (
        <B2BButton variant="outline" onClick={reintentar}>
          Reintentar
        </B2BButton>
      )}
    </B2BPanel>
  );
}
