import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { notificarVacacionesRechazadas } from "@/lib/services/email/rrhhNotificaciones";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Rechaza una solicitud de vacaciones pendiente.
 *
 * Hermano de `[id]/aprobar` — hasta ahora esa era la única ruta que existía,
 * pese a que `vacaciones/page.tsx` ya tenía un botón "Rechazar" cableado a
 * `POST /api/rrhh/vacaciones/{id}/rechazar` (auditoría "OBRAPRO Enterprise
 * OS" jonathangneis, 2026-09-30): al no existir esta ruta, el botón
 * devolvía 404 en producción.
 *
 * A diferencia de aprobar, rechazar NO descuenta saldo ni genera comprobante
 * PDF — el feriado legal del trabajador queda intacto.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json(
      { error: "Falta el id de la solicitud." },
      { status: 400 },
    );
  }

  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { sesion } = auth;

  const accesoModulo = await verificarModuloDelPlan(
    sesion.organizationId,
    "rrhh",
  );
  if (!accesoModulo.ok) {
    return NextResponse.json(
      { error: accesoModulo.error },
      { status: accesoModulo.status },
    );
  }

  const limite = await checkRateLimit(`rechazar-vacaciones:${auth.sesion.uid}`, { maxRequests: 30, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiados rechazos seguidos. Espera un momento." }, { status: 429 });
  }

  // Motivo opcional del rechazo, para incluir en el correo al trabajador.
  let motivo: string | undefined;
  try {
    const body = await request.json();
    if (typeof body?.motivo === "string" && body.motivo.trim()) {
      motivo = body.motivo.trim();
    }
  } catch {
    // Body vacío es válido — el botón del dashboard no envía ninguno.
  }

  try {
    const db = adminDb();
    const vacacionRef = db.collection("vacaciones").doc(id);
    const vacacionSnap = await vacacionRef.get();

    if (!vacacionSnap.exists) {
      return NextResponse.json(
        { error: "La solicitud no existe." },
        { status: 404 },
      );
    }
    const vacacion = vacacionSnap.data()!;

    if (vacacion.organizationId !== sesion.organizationId) {
      // 404 y no 403: un 403 confirmaría que el id existe en otra organización.
      return NextResponse.json(
        { error: "La solicitud no existe o no pertenece a tu organización." },
        { status: 404 },
      );
    }
    if (vacacion.estado === "Aprobado") {
      return NextResponse.json(
        {
          error:
            "La solicitud ya fue aprobada — no se puede rechazar. Debe anularse desde el módulo correspondiente.",
        },
        { status: 400 },
      );
    }
    if (vacacion.estado === "Rechazado") {
      return NextResponse.json(
        { error: "La solicitud ya fue rechazada." },
        { status: 400 },
      );
    }

    await vacacionRef.update({
      estado: "Rechazado",
      rechazadoPor: sesion.uid,
      rechazadoEn: FieldValue.serverTimestamp(),
      ...(motivo ? { motivoRechazo: motivo } : {}),
    });

    // Notificación al trabajador — best-effort: si el correo falla, el
    // rechazo ya quedó registrado y no hay que deshacerlo por eso.
    const trabajadorId = vacacion.trabajadorId as string | undefined;
    if (trabajadorId) {
      try {
        const trabajador = await liquidacionAdminRepository.getTrabajador(
          trabajadorId,
          sesion.organizationId,
        );
        // Regla única de destinatario: ignora el correo sintético del portal.
        const destinatario = correoDeTrabajador(trabajador);
        if (trabajador && destinatario) {
          const appOrigin = resolverAppOrigin(request);
          notificarVacacionesRechazadas({
            destinatario,
            nombreTrabajador:
              vacacion.trabajadorNombre ??
              `${trabajador.nombres} ${trabajador.apellidos}`,
            fechaInicio: vacacion.fechaInicio ?? "—",
            fechaFin: vacacion.fechaFin ?? "—",
            diasHabiles: Number(vacacion.dias) || 0,
            motivo,
            portalUrl: `${appOrigin}/portal/solicitudes`,
          }).catch((err) =>
            console.error(
              "[api/rrhh/vacaciones/rechazar] Notificación al trabajador falló:",
              err,
            ),
          );
        }
      } catch (err) {
        console.error(
          "[api/rrhh/vacaciones/rechazar] No se pudo notificar al trabajador:",
          err,
        );
      }
    }

    return NextResponse.json({
      ok: true,
      mensaje: "Solicitud rechazada.",
    });
  } catch (error) {
    console.error("[api/rrhh/vacaciones/rechazar] Error:", error);
    return NextResponse.json(
      { error: "Error interno al rechazar la solicitud." },
      { status: 500 },
    );
  }
}
