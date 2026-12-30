"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useSubscription } from "./useSubscription";

type ProFeature = "pdfExport" | "ia" | "pro";

/**
 * Gate reutilizable para features Pro en la UI.
 *
 * `requirePro(action, feature)` ejecuta la acción si el plan la permite; si no,
 * ofrece ir a la página de planes. Es un NUDGE de UX — el enforcement duro vive
 * server-side (p. ej. el copiloto IA en /api/ia/copilot, el límite de proyectos
 * en /api/projects). La exportación de PDF es client-side, por lo que aquí el
 * gate es solo de experiencia (no de seguridad).
 *
 * Uso:
 *   const { requirePro } = useProGate();
 *   <button onClick={() => requirePro(generatePDF, "pdfExport")}>Exportar PDF</button>
 */
export function useProGate() {
  const router = useRouter();
  const sub = useSubscription();

  const allows = (feature: ProFeature): boolean => {
    // Optimista mientras carga o si no se pudo conocer el plan (COB-12): no se
    // bloquea a un cliente que paga por una falla de carga, ni se le propone
    // pagar. El servidor aplica el plan real.
    if (sub.loading || !sub.planConocido) return true;
    if (feature === "pdfExport") return sub.canExportPdf;
    if (feature === "ia") return sub.canUseIA;
    return sub.isPro;
  };

  const requirePro = (
    action: () => void,
    feature: ProFeature = "pro",
  ): void => {
    if (allows(feature)) {
      action();
      return;
    }
    const aviso =
      feature === "pdfExport"
        ? "La exportación PDF viene desde el plan Profesional OGUC."
        : "Esta función es parte del plan Constructora. ¿Quieres ver los planes y actualizar?";
    toast(aviso, {
      action: {
        label: "Ver planes",
        onClick: () => router.push("/dashboard/billing"),
      },
    });
  };

  return { ...sub, allows, requirePro };
}
