/**
 * GET /api/asistentes/cuota
 *
 * Uso mensual de IA de los asistentes de la organización del usuario, para el
 * índice de asistentes. NO consume cuota (solo lee `organizaciones/{org}/uso_ia`).
 *
 * Respuesta: { plan, mes, usado, limite, restante, incluyeIA }
 *   · `limite` y `restante` son `null` cuando el plan no tiene tope.
 *   · Con un plan sin IA devuelve `incluyeIA:false` sin leer el contador.
 *
 * Header: Authorization: Bearer <idToken>
 */

import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { getActivePlan } from "@/lib/services/planService";
import { planLimits } from "@/types/billing";
import { estadoCuotaParaJSON, leerEstadoCuota } from "@/lib/ai/asistentes/cuota";

export const runtime = "nodejs";

const RATE_LIMIT_CUOTA = { maxRequests: 30, windowMs: 60_000 } as const;

export const GET = withAuth(async (req, { uid, organizationId, payload }) => {
  const invitado = denyIfAnonimo(payload);
  if (invitado) return invitado;
  const lim = await checkRateLimit(
    `asistentes-cuota:${uid}:${getClientIp(req)}`,
    RATE_LIMIT_CUOTA,
  );
  if (!lim.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Intenta de nuevo en unos segundos." },
      { status: 429 },
    );
  }

  // Misma resolución de organización que /api/billing/status.
  const orgId = organizationId ?? `org_${uid}`;

  try {
    const plan = await getActivePlan(orgId);
    if (!planLimits(plan).ia) {
      return NextResponse.json({
        plan,
        mes: null,
        usado: 0,
        limite: 0,
        restante: 0,
        incluyeIA: false,
      });
    }
    const estado = await leerEstadoCuota(orgId, plan);
    return NextResponse.json({ ...estadoCuotaParaJSON(estado), incluyeIA: true });
  } catch (err) {
    console.error("[asistentes/cuota] No se pudo leer la cuota:", err);
    return NextResponse.json(
      { error: "No se pudo leer el uso de IA del mes." },
      { status: 500 },
    );
  }
});
