/**
 * POST /api/integraciones/sii-dte/estado   Body: { documento: "factura"|"nota", id }
 * Consulta al proveedor el estado (pendiente / aceptado / rechazado) de un DTE ya
 * emitido y lo guarda en el documento. Los estados finales no se vuelven a consultar.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimitAsync, rateLimitHeaders, API_RATE_LIMIT } from "@/lib/security/rateLimit";
import { rateLimitedResponse, badRequestResponse } from "@/lib/security/apiAuth";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { consultarEstadoDTE } from "@/lib/services/sii/dteProvider";
import { respuestaDeErrorDte } from "@/lib/services/sii/errorHttp";

export const runtime = "nodejs";
export const maxDuration = 30;

const ROLES_FINANZAS = ["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"] as const;
const schema = z.object({ documento: z.enum(["factura", "nota"]), id: z.string().min(1).max(128) });

export async function POST(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_FINANZAS);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const rl = await checkRateLimitAsync(`dte-estado:${sesion.organizationId}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return badRequestResponse("Indica documento (factura | nota) e id.");

  try {
    const r = await consultarEstadoDTE({ organizationId: sesion.organizationId, ...p.data });
    return NextResponse.json(r, { headers: rateLimitHeaders(rl) });
  } catch (err) {
    return respuestaDeErrorDte(err, "api/integraciones/sii-dte/estado");
  }
}
