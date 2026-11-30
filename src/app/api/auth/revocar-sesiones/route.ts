/**
 * POST /api/auth/revocar-sesiones — cierra la sesión en todos los dispositivos.
 *
 * ── Qué se corrigió (28-ago-2026) ───────────────────────────────────────
 * El panel de seguridad del perfil listaba sesiones INVENTADAS (dispositivos,
 * IPs, ciudades, y una marcada como "IP nueva" que la interfaz resaltaba como
 * alerta de intrusión) y "revocar" solo filtraba ese arreglo en memoria.
 * Ninguna sesión se cerraba.
 *
 * Combinado con el cambio de contraseña —que tampoco cambiaba nada— y el 2FA
 * —que aceptaba cualquier código—, alguien que sospechaba una intrusión
 * recibía tres confirmaciones de éxito y no quedaba protegido por ninguna.
 *
 * ── Por qué no hay lista de dispositivos ────────────────────────────────
 * Firebase Auth no expone las sesiones activas de un usuario: no hay API para
 * enumerarlas. Inventar la lista fue precisamente el error anterior. Lo que sí
 * existe es `revokeRefreshTokens`, que invalida TODOS los refresh tokens de
 * golpe. Así que se ofrece esa acción y nada más, dicha con su nombre.
 *
 * Efecto real: cada dispositivo pierde el acceso al vencer su ID token
 * (una hora como máximo, normalmente antes). La sesión del navegador que
 * ejecuta la acción también cae — por eso el llamador debe cerrar sesión
 * localmente a continuación.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limite = await checkRateLimit(`revocar-sesiones:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera unos minutos." },
      { status: 429 },
    );
  }

  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Token de sesión requerido." }, { status: 401 });
  }

  // Un token inválido, vencido o ya revocado es un 401 (no un 500 "reintenta":
  // reintentar con el mismo token nunca va a funcionar).
  let decoded;
  try {
    // checkRevoked: true — si el token ya fue revocado en otro dispositivo, esta
    // petición no debe aceptarse aunque el token siga sin expirar.
    decoded = await adminAuth().verifyIdToken(header.slice(7).trim(), true);
  } catch {
    return NextResponse.json({ error: "Sesión inválida o expirada." }, { status: 401 });
  }

  try {
    await adminAuth().revokeRefreshTokens(decoded.uid);

    // Se registra DESPUÉS de revocar y sin bloquear la respuesta si falla: el
    // usuario está reaccionando a una posible intrusión y lo urgente es cerrar
    // el acceso, no dejar constancia.
    const organizationId = (decoded.organizationId as string | undefined) ?? null;
    if (organizationId) {
      await registrarAuditoria({
        organizationId,
        entidad: "sesion",
        entidadId: decoded.uid,
        accion: "sesiones_revocadas",
        realizadoPor: decoded.uid,
        motivo: "El usuario cerró la sesión en todos los dispositivos desde su perfil.",
        ipCliente: ip,
      });
    }

    return NextResponse.json({
      ok: true,
      revocadasDesde: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[api/auth/revocar-sesiones] Error:", error);
    return NextResponse.json(
      { error: "No se pudieron cerrar las sesiones. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
