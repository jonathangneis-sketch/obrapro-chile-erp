/**
 * POST /api/rrhh/conciliacion/[id]/aprobar — aprueba o rechaza las horas
 * extraordinarias de una jornada.
 *
 * ── Qué se corrigió (28-ago-2026) ───────────────────────────────────────
 * Esta ruta existía y parecía correcta, pero llamaba a `AsistenciaRepository`
 * —SDK CLIENTE— desde un route handler. Sin `window` esas escrituras salen
 * sin autenticar y Firestore las rechaza; el `catch` de más abajo lo
 * convertía en un 500 genérico. Aprobar horas extra nunca funcionó.
 * Ver `AsistenciaAdminRepository` para el detalle.
 *
 * Además faltaban tres cosas propias de una decisión que altera la
 * remuneración y que la DT puede fiscalizar:
 *   · control de rol (cualquier miembro autenticado podía aprobar),
 *   · tope contra el marcaje real (se podía aprobar más horas de las
 *     efectivamente registradas),
 *   · registro de auditoría con el valor anterior.
 */
import { NextRequest, NextResponse } from "next/server";
import { asistenciaAdminRepository } from "@/lib/repositories/AsistenciaAdminRepository";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

const LIMITE_APROBACION = { maxRequests: 60, windowMs: 60_000 };

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  const auth = await verificarSesionStaff(req, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  // Candado de PLAN, no de rol: el rol ya se validó arriba. Son dos preguntas
  // distintas ("¿puedes tú?" vs "¿lo contrató tu empresa?") y por eso esto
  // responde 402 y no 403. Ver src/lib/auth/moduloGuard.ts.
  const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json(
      { error: accesoModulo.error },
      { status: accesoModulo.status },
    );
  }

  const limite = await checkRateLimit(`aprobar-horas-extra:${sesion.uid}`, LIMITE_APROBACION);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas aprobaciones seguidas. Espera un momento." },
      { status: 429 },
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      estado?: unknown;
      horasAprobadas?: unknown;
    };

    if (body.estado !== "aprobado" && body.estado !== "rechazado") {
      return NextResponse.json(
        { error: "Estado inválido: debe ser \"aprobado\" o \"rechazado\"." },
        { status: 400 },
      );
    }

    const resultado = await asistenciaAdminRepository.actualizarEstadoHorasExtra(
      sesion.organizationId,
      id,
      body.estado,
      Number(body.horasAprobadas) || 0,
    );

    if (!resultado) {
      return NextResponse.json({ error: "No encontramos esa jornada." }, { status: 404 });
    }

    const { anterior, horasAplicadas } = resultado;

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "resumen_jornada",
      entidadId: id,
      accion: body.estado === "aprobado" ? "horas_extra_aprobadas" : "horas_extra_rechazadas",
      realizadoPor: sesion.uid,
      rolUsuario: sesion.rolAplicacion,
      valorAnterior: {
        estadoHorasExtra: anterior.estadoHorasExtra ?? "pendiente",
        horasExtraAprobadas: anterior.horasExtraAprobadas ?? 0,
      },
      valorNuevo: {
        estadoHorasExtra: body.estado,
        horasExtraAprobadas: horasAplicadas,
        // Se deja constancia de cuántas horas registró el marcaje, para poder
        // verificar después que lo aprobado nunca las excedió.
        horasExtraRegistradas: anterior.horasExtra ?? 0,
        trabajadorId: anterior.trabajadorId ?? null,
        fecha: anterior.fecha ?? null,
      },
      ipCliente: getClientIp(req),
    });

    return NextResponse.json({
      ok: true,
      estado: body.estado,
      horasAprobadas: horasAplicadas,
      // Se informa cuando se recortó: la UI debe mostrar lo que realmente
      // quedó aprobado, no lo que el usuario pidió.
      recortadaAlMarcaje: horasAplicadas < (Number(body.horasAprobadas) || 0),
    });
  } catch (error) {
    console.error("[api/rrhh/conciliacion/[id]/aprobar] Error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar las horas extraordinarias." },
      { status: 500 },
    );
  }
}
