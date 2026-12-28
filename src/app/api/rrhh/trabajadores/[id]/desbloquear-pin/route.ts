/**
 * POST /api/rrhh/trabajadores/[id]/desbloquear-pin
 *
 * Levanta el bloqueo del PIN de firma de un trabajador (5 intentos fallidos
 * seguidos lo bloquean 15 minutos). Existe porque el contador es compartido
 * entre el marcaje por QR y la firma de documentos: sin esto, quien conoce el
 * RUT de un compañero puede mantenerlo bloqueado y nadie en la empresa puede
 * levantarlo.
 *
 * - Solo roles de nómina (SUPER_ADMIN, ADMIN, RRHH, CONTADOR) con el módulo
 *   RRHH contratado. La organización sale del token, nunca de la petición.
 * - Solo toca los contadores del PIN; no cambia ni revela el PIN ni su hash.
 * - Deja constancia en la bitácora de auditoría y, si no puede dejarla,
 *   NO desbloquea (el desbloqueo es un acto de seguridad: sin evidencia no vale).
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { AuditLogService } from "@/lib/services/auditLogService";

export const runtime = "nodejs";

const LIMITE = { maxRequests: 30, windowMs: 60_000 };
// Freno por TRABAJADOR (no por quien desbloquea): sin él, un rol de nómina podría
// repetir «4 intentos, desbloquear, 4 más» y adivinar un PIN. 3 al día es criterio
// de producto, no un plazo legal.
const LIMITE_POR_TRABAJADOR = { maxRequests: 3, windowMs: 24 * 60 * 60_000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { sesion } = auth;

  try {
    const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
    if (!accesoModulo.ok) {
      return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
    }

    const limite = await checkRateLimit(`desbloquear-pin:${sesion.uid}`, LIMITE);
    if (!limite.allowed) {
      return NextResponse.json({ error: "Demasiadas solicitudes. Espera un momento." }, { status: 429 });
    }

    const ref = adminDb().collection("trabajadores").doc(id);
    const snap = await ref.get();
    const data = snap.data();
    // Misma respuesta si no existe o es de otra organización: no revela cuál.
    if (!snap.exists || !data || data.organizationId !== sesion.organizationId) {
      return NextResponse.json({ error: "Trabajador no encontrado." }, { status: 404 });
    }

    const bloqueadoHasta = typeof data.pinBloqueadoHasta === "number" ? data.pinBloqueadoHasta : 0;
    const intentos = typeof data.pinIntentosFallidos === "number" ? data.pinIntentosFallidos : 0;
    if (bloqueadoHasta <= 0 && intentos <= 0) {
      return NextResponse.json({ ok: true, yaLibre: true });
    }

    // Solo se gasta el tope de un trabajador que SÍ es de esta organización y
    // sí estaba bloqueado o con fallos (un «ya libre» no cuenta).
    const topeTrabajador = await checkRateLimit(
      `desbloquear-pin-trab:${sesion.organizationId}:${id}`,
      LIMITE_POR_TRABAJADOR,
    );
    if (!topeTrabajador.allowed) {
      return NextResponse.json(
        { error: "Este PIN ya se desbloqueó varias veces hoy. Si el problema sigue, restablece la clave del portal o contacta a soporte." },
        { status: 429 },
      );
    }

    // Primero la evidencia: si la bitácora falla, el PIN queda como estaba.
    await new AuditLogService().registrar({
      organizationId: sesion.organizationId,
      entidad: "trabajador",
      entidadId: id,
      accion: "pin_desbloqueado",
      realizadoPor: sesion.uid,
      rolUsuario: sesion.rolAplicacion,
      valorAnterior: { pinIntentosFallidos: intentos, bloqueado: bloqueadoHasta > Date.now() },
      valorNuevo: { pinIntentosFallidos: 0, bloqueado: false },
      ipCliente: getClientIp(request),
    });

    await ref.update({ pinIntentosFallidos: 0, pinBloqueadoHasta: 0 });
    return NextResponse.json({ ok: true, yaLibre: false });
  } catch (error) {
    console.error("[api/rrhh/trabajadores/desbloquear-pin] Error:", error);
    return NextResponse.json({ error: "No se pudo desbloquear el PIN." }, { status: 500 });
  }
}
