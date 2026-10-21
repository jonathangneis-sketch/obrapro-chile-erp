/**
 * POST /api/rrhh/liquidaciones/emitir-lote
 *
 * Emite y avisa por correo las liquidaciones de un periodo, de a tramos. Ver
 * `liquidacionLoteService` para las garantías (serie, pausa, idempotencia).
 *
 * Body: { periodo: "YYYY-MM", reintentar?: boolean, desde?: string }
 * El cliente repite la llamada con `desde = siguiente` hasta que `siguiente`
 * sea null.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { liquidacionLoteService } from "@/lib/services/liquidacionLoteService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Cada llamada ya procesa hasta 20; se acotan las llamadas por minuto. */
const LIMITE_LOTE = { maxRequests: 10, windowMs: 60_000 };

export async function POST(request: NextRequest) {
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { sesion } = auth;

  const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  const limite = await checkRateLimit(`emitir-lote:${sesion.uid}`, LIMITE_LOTE);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes seguidas. Espera un momento." },
      { status: 429 },
    );
  }

  let body: { periodo?: unknown; reintentar?: unknown; desde?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }
  const periodo = typeof body.periodo === "string" ? body.periodo : "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) {
    return NextResponse.json(
      { error: "El periodo debe tener el formato AAAA-MM." },
      { status: 400 },
    );
  }

  try {
    const resultado = await liquidacionLoteService.emitirLote({
      organizationId: sesion.organizationId,
      periodo,
      actorUid: sesion.uid,
      actorRol: sesion.rolAplicacion,
      appOrigin: resolverAppOrigin(request),
      ipCliente: getClientIp(request),
      reintentar: body.reintentar === true,
      desde: typeof body.desde === "string" ? body.desde : undefined,
    });
    return NextResponse.json({ ok: true, ...resultado });
  } catch (error) {
    console.error("[api/rrhh/liquidaciones/emitir-lote] Error:", error);
    return NextResponse.json(
      { error: "Error interno al emitir el lote." },
      { status: 500 },
    );
  }
}
