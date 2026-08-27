/**
 * POST   /api/rrhh/trabajadores/[id]/portal — habilita el Portal del Trabajador
 * DELETE /api/rrhh/trabajadores/[id]/portal — revoca el acceso
 *
 * La cuenta que se crea es una identidad de Firebase Auth separada, SIN claim
 * `organizationId` y sin membresía en la organización: solo puede leer sus
 * propios documentos a través de `/api/portal/*`. El razonamiento completo está
 * en `portalTrabajadorService.ts` y en `apiSession.ts`.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { portalTrabajadorService } from "@/lib/services/portalTrabajadorService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";

const LIMITE_INVITACION = { maxRequests: 20, windowMs: 60_000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const limite = await checkRateLimit(`portal-invite:${sesion.uid}`, LIMITE_INVITACION);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas invitaciones seguidas. Espera un momento." },
      { status: 429 },
    );
  }

  let email = "";
  try {
    const body = (await request.json()) as { email?: string };
    email = (body?.email ?? "").trim();
  } catch {
    return NextResponse.json({ error: "Body inválido." }, { status: 400 });
  }
  if (!email) {
    return NextResponse.json({ error: "Falta el correo del trabajador." }, { status: 400 });
  }

  try {
    const resultado = await portalTrabajadorService.invitar({
      trabajadorId: id,
      organizationId: sesion.organizationId,
      email,
      actorUid: sesion.uid,
      actorRol: sesion.rolAplicacion,
      appOrigin: resolverAppOrigin(request),
      ipCliente: getClientIp(request),
    });

    if (!resultado.ok) {
      const mensajes: Record<string, { status: number; error: string }> = {
        trabajador_no_encontrado: {
          status: 404,
          error: "El trabajador no existe o no pertenece a tu organización.",
        },
        email_invalido: { status: 400, error: "El correo no tiene un formato válido." },
        email_pertenece_a_staff: {
          status: 409,
          error:
            "Ese correo ya pertenece a una cuenta de usuario del ERP. Usa un correo personal " +
            "distinto para el portal del trabajador.",
        },
        email_de_otro_trabajador: {
          status: 409,
          error: "Ese correo ya está asociado al portal de otro trabajador.",
        },
        trabajador_inactivo: {
          status: 409,
          error: "El trabajador está inactivo o suspendido. Regulariza su estado antes de dar acceso.",
        },
      };
      const detalle = mensajes[resultado.motivo ?? ""] ?? {
        status: 400,
        error: "No se pudo habilitar el portal.",
      };
      return NextResponse.json({ error: detalle.error }, { status: detalle.status });
    }

    return NextResponse.json({
      ok: true,
      portalUid: resultado.portalUid,
      correoEnviado: resultado.correoEnviado,
      errorCorreo: resultado.errorCorreo,
      // Solo viene cuando el correo falló, para que RRHH pueda entregarlo por
      // otra vía. Es un enlace de un solo uso: quien lo tenga puede fijar la
      // contraseña, así que la UI debe tratarlo como dato sensible.
      linkActivacion: resultado.linkActivacion,
    });
  } catch (error) {
    console.error("[api/rrhh/trabajadores/portal] Error:", error);
    return NextResponse.json({ error: "Error interno al habilitar el portal." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const resultado = await portalTrabajadorService.revocar({
      trabajadorId: id,
      organizationId: sesion.organizationId,
      actorUid: sesion.uid,
      actorRol: sesion.rolAplicacion,
      ipCliente: getClientIp(request),
    });
    if (!resultado.ok) {
      return NextResponse.json(
        { error: "El trabajador no existe o no pertenece a tu organización." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/rrhh/trabajadores/portal] Error al revocar:", error);
    return NextResponse.json({ error: "Error interno al revocar el acceso." }, { status: 500 });
  }
}
