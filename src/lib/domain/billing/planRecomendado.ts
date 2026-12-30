/**
 * Plan que recomienda el onboarding. Solo decide la recomendación: lo que trae
 * cada plan vive en `CATALOGO_PLANES`.
 *
 * Quien ejecuta obras necesita personal, subcontratos (Abastecimiento) y estados
 * de pago con Finanzas: esos módulos empiezan en Constructora (ID `pro`), así
 * que nunca se le recomienda Profesional OGUC (ID `estudio`).
 */
import type { Plan } from "@/types/billing";

export function planRecomendado(
  actor: "persona_natural" | "empresa" | null,
  rol: "disenio" | "ejecucion" | null,
  volumen: "1-2" | "3-15" | "15+" | null,
): Plan {
  if (actor !== "empresa") return "free";
  if (rol === "disenio") return "estudio";
  if (rol === "ejecucion") return volumen === "15+" ? "enterprise" : "pro";
  return "free";
}
