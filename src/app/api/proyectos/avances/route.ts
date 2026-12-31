/**
 * POST /api/proyectos/avances   cuerpo: { ids: string[] }
 *
 * Avance físico de varias obras de la organización del token, con el resumen
 * compartido de `avanceObrasServidor` (se recalcula cada 10 minutos como
 * máximo). Lo usan el inicio, el portafolio y el cierre de proyectos.
 *
 * La organización sale del token; una obra de otra organización simplemente no
 * aparece en la respuesta.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { avancesDeOrganizacion } from "@/lib/services/avanceObrasServidor";

export const runtime = "nodejs";

const LIMITE = { maxRequests: 60, windowMs: 60_000 };

export async function POST(request: NextRequest) {
  const auth = await verificarSesionStaff(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;
  if (!sesion.organizationId) {
    return NextResponse.json({ error: "Tu cuenta no tiene una empresa asociada." }, { status: 403 });
  }

  const limite = await checkRateLimit(`avances-obras:${sesion.uid}`, LIMITE);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas solicitudes. Espera un momento." }, { status: 429 });
  }

  let cuerpo: { ids?: unknown };
  try {
    cuerpo = (await request.json()) as { ids?: unknown };
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  try {
    const avances = await avancesDeOrganizacion(sesion.organizationId, cuerpo?.ids);
    return NextResponse.json({ avances });
  } catch (error) {
    console.error("[api/proyectos/avances] Error:", error);
    return NextResponse.json({ error: "No se pudo calcular el avance de las obras." }, { status: 500 });
  }
}
