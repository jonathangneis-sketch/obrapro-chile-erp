import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { esOperadorPlataforma } from "@/lib/auth/operadorPlataforma";
import {
  COLECCION_SOLICITUDES_RUT,
  resolverReclamoRut,
  type SolicitudReclamoRut,
} from "@/lib/services/reclamoRut";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { badRequest, handleApiError, tooManyRequests } from "@/lib/infrastructure/apiError";

/**
 * /api/plataforma/reclamos-rut — reclamos de RUT de empresa (30-dic-2026).
 *
 *  · GET  lista las solicitudes pendientes (las 50 más antiguas primero).
 *  · POST { solicitudId, decision: "aprobar" | "rechazar", nota? } la resuelve.
 *
 * SOLO el operador de la plataforma (equipo de OBRA PRO, `esOperadorPlataforma`:
 * correo en `OPERADORES_PLATAFORMA`/`ALERTAS_EMAIL` y verificado). Un
 * SUPER_ADMIN de una empresa cliente NO es operador. Antes de aprobar se pide
 * a la empresa un documento del SII (e-RUT o carpeta tributaria).
 */
async function operador(request: NextRequest) {
  const rl = await checkRateLimit(`plataforma-rut:${getClientIp(request)}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) return { ok: false as const, res: tooManyRequests(Math.ceil(rl.resetInMs / 1000)) };
  const ses = await verificarSesionStaff(request);
  if (!ses.ok) {
    return { ok: false as const, res: NextResponse.json({ error: ses.error }, { status: ses.status }) };
  }
  if (!(await esOperadorPlataforma(ses.sesion))) {
    return {
      ok: false as const,
      res: NextResponse.json({ error: "Solo el equipo de OBRA PRO puede ver esta sección." }, { status: 403 }),
    };
  }
  return { ok: true as const, uid: ses.sesion.uid };
}

export async function GET(request: NextRequest) {
  try {
    const o = await operador(request);
    if (!o.ok) return o.res;
    const snap = await adminDb()
      .collection(COLECCION_SOLICITUDES_RUT)
      .where("estado", "==", "pendiente")
      .limit(50)
      .get();
    const solicitudes = snap.docs
      .map((d) => ({ ...(d.data() as Omit<SolicitudReclamoRut, "id">), id: d.id }))
      .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
    return NextResponse.json({ solicitudes });
  } catch (error) {
    return handleApiError("plataforma/reclamos-rut", error, request);
  }
}

export async function POST(request: NextRequest) {
  try {
    const o = await operador(request);
    if (!o.ok) return o.res;
    let body: Record<string, unknown>;
    try {
      body = ((await request.json()) as Record<string, unknown> | null) ?? {};
    } catch {
      return badRequest("Body JSON inválido.");
    }
    const solicitudId = typeof body.solicitudId === "string" ? body.solicitudId.trim() : "";
    const decision = body.decision;
    if (!solicitudId || (decision !== "aprobar" && decision !== "rechazar")) {
      return badRequest("Indica la solicitud y si se aprueba o se rechaza.");
    }
    const nota = typeof body.nota === "string" ? body.nota.trim() : undefined;
    const r = await resolverReclamoRut(adminDb(), {
      solicitudId,
      decision,
      operadorUid: o.uid,
      ...(nota ? { nota } : {}),
    });
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json({ ok: true, estado: r.estado });
  } catch (error) {
    return handleApiError("plataforma/reclamos-rut", error, request);
  }
}
