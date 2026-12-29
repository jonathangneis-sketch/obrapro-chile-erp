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
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { portalTrabajadorService } from "@/lib/services/portalTrabajadorService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";

const LIMITE_INVITACION = { maxRequests: 20, windowMs: 60_000 };

const MENSAJE_RUT_OTRA_ORG =
  "Ese RUT ya tiene una cuenta de portal activa en otra empresa, así que no se puede habilitar aquí. Si el trabajador cambió de empleador, escribe a soporte para traspasar la cuenta.";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { sesion } = auth;

  const limite = await checkRateLimit(`portal-invite:${sesion.uid}`, LIMITE_INVITACION);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas invitaciones seguidas. Espera un momento." },
      { status: 429 }
    );
  }

  let email = "";
  let modo = "email";
  try {
    const body = (await request.json()) as { email?: string; modo?: string };
    email = (body?.email ?? "").trim();
    if (body?.modo === "rut") modo = "rut";
  } catch {
    return NextResponse.json({ error: "Body inválido." }, { status: 400 });
  }

  try {
    if (modo === "rut") {
      const resultado = await portalTrabajadorService.habilitarPorRut({
        trabajadorId: id,
        organizationId: sesion.organizationId,
        actorUid: sesion.uid,
        actorRol: sesion.rolAplicacion,
        ipCliente: getClientIp(request),
      });

      if (!resultado.ok) {
        // Se traduce el motivo interno (igual que el flujo por correo): no se
        // devuelve el código crudo y "no existe / es de otra organización" es 404.
        const mensajesRut: Record<string, { status: number; error: string }> = {
          trabajador_no_encontrado: {
            status: 404,
            error: "El trabajador no existe o no pertenece a tu organización.",
          },
          trabajador_inactivo: {
            status: 409,
            error: "El trabajador está inactivo o suspendido. Regulariza su estado antes de dar acceso.",
          },
          trabajador_sin_rut: { status: 400, error: "El trabajador no tiene RUT registrado." },
          rut_invalido: { status: 400, error: "El RUT del trabajador no es válido." },
          rut_duplicado: {
            status: 409,
            error: "Ese RUT ya tiene portal en otra ficha. Si volvió a la empresa, abre su ficha anterior, revoca el acceso y vuelve a habilitarlo aquí.",
          },
          email_pertenece_a_staff: {
            status: 409,
            error: "Ese RUT ya pertenece a una cuenta de usuario del ERP.",
          },
          rut_con_cuenta_en_otra_organizacion: {
            status: 409,
            error: MENSAJE_RUT_OTRA_ORG,
          },
        };
        const detalleRut = mensajesRut[resultado.motivo ?? ""] ?? {
          status: 400,
          error: "No se pudo habilitar el portal por RUT.",
        };
        return NextResponse.json({ error: detalleRut.error }, { status: detalleRut.status });
      }

      return NextResponse.json({
        ok: true,
        modo: "rut",
        claveInicial: resultado.claveInicial,
      });
    }

    // Flujo original por email
    if (!email) {
      return NextResponse.json({ error: "Falta el correo del trabajador." }, { status: 400 });
    }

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
        email_cuenta_ajena: {
          status: 409,
          error:
            "Ese correo ya tiene una cuenta en ObraPro que no es del portal de este trabajador. Usa otro correo.",
        },
        rut_con_cuenta_en_otra_organizacion: {
          status: 409,
          error: MENSAJE_RUT_OTRA_ORG,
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
      linkActivacion: resultado.linkActivacion,
    });
  } catch (error) {
    console.error("[api/rrhh/trabajadores/portal] Error:", error);
    return NextResponse.json({ error: "Error interno al habilitar el portal." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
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
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/rrhh/trabajadores/portal] Error al revocar:", error);
    return NextResponse.json({ error: "Error interno al revocar el acceso." }, { status: 500 });
  }
}
