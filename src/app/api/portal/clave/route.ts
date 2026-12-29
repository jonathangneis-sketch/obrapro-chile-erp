/**
 * POST /api/portal/clave
 *
 * Cambio de contraseña del Portal del Trabajador.
 *
 * ── Por qué esta ruta existe ──────────────────────────────────────────────────
 * La clave inicial de las cuentas creadas por RUT se la entregaba RRHH al
 * trabajador. Si el trabajador no podía cambiarla (no existía ninguna pantalla
 * ni endpoint), esa clave se quedaba vigente para siempre y la conocían dos
 * personas: el trabajador y RRHH. Con la clave derivada del RUT, además,
 * cualquiera que supiera el RUT podía entrar.
 *
 * Ahora la clave inicial es aleatoria y el claim `debeCambiarClave` obliga a
 * cambiarla: mientras siga pendiente, `verificarSesionPortal` rechaza TODAS
 * las rutas del portal salvo esta. El bloqueo es del servidor, no de la
 * pantalla, para que no se pueda saltar llamando a la API a mano.
 *
 * ── Seguridad ─────────────────────────────────────────────────────────────────
 * - Sesión de portal verificada (el `trabajadorId` sale de los claims, nunca
 *   del cuerpo).
 * - La contraseña nueva se valida contra la política de `validarClavePortal`
 *   (largo, letra + número, y que no sea el RUT ni una clave obvia).
 * - El cambio voluntario exige la contraseña actual, verificada en el servidor.
 *   No se pide en el cambio obligatorio del primer ingreso. La recuperación
 *   no pasa por aquí: usa el enlace de un solo uso de Firebase.
 * - Nunca se registra la contraseña: ni en la auditoría, ni en los logs.
 * - Al terminar se revocan los refresh tokens: la sesión abierta en el
 *   celular termina y el trabajador entra de nuevo con la clave nueva.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminAuth } from "@/lib/firebaseAdmin";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { requiereCambioClave, validarClavePortal } from "@/lib/portal/clave";
import { verificarCredenciales } from "@/lib/portal/verificarCredenciales";
import { json } from "@/lib/portal/perfil/respuesta";

export const runtime = "nodejs";

/** Cambiar la clave es raro: un límite bajo alcanza y frena a un atacante. */
const LIMITE_CAMBIO_CLAVE = { maxRequests: 5, windowMs: 60_000 };

export async function POST(request: NextRequest) {
  // Esta es la ÚNICA ruta del portal que puede usarse con el cambio pendiente.
  const auth = await verificarSesionPortal(request, {
    permitirClavePendiente: true,
  });
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(
    `cambio-clave-portal:${sesion.uid}`,
    LIMITE_CAMBIO_CLAVE,
  );
  if (!limite.allowed) {
    return json(
      { error: "Demasiados intentos seguidos. Espera un minuto." },
      429,
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) ?? {};
    const nueva = body?.nueva;

    // El RUT de la ficha se usa solo para RECHAZAR contraseñas derivadas de él.
    const trabajador = await liquidacionAdminRepository.getTrabajador(
      sesion.trabajadorId,
      sesion.organizationId,
    );
    if (!trabajador) {
      return json({ error: "No encontramos tu ficha." }, 404);
    }

    const validacion = validarClavePortal(nueva, trabajador.rut);
    if (!validacion.ok) {
      return json({ error: validacion.error }, 400);
    }

    const nuevaClave = nueva as string;

    // La cuenta de Auth debe seguir siendo la del trabajador de la sesión: si
    // el uid ya no existe, la sesión no sirve para nada más.
    const usuario = await adminAuth().getUser(sesion.uid);
    if (usuario.disabled) {
      return json(
        { error: "Esta cuenta está deshabilitada. Avisa a Recursos Humanos." },
        403,
      );
    }

    const claims = (usuario.customClaims ?? {}) as Record<string, unknown>;
    // Se decide con los claims actuales de la cuenta, no con nada del cliente.
    if (!requiereCambioClave(claims, usuario.email)) {
      const actual = body?.actual;
      if (typeof actual !== "string" || !actual) {
        return json(
          { error: "Escribe tu contraseña actual.", pideClaveActual: true },
          400,
        );
      }
      // 400 y no 401: la sesión sigue siendo válida.
      if (!usuario.email || (await verificarCredenciales(usuario.email, actual)) !== sesion.uid) {
        return json(
          { error: "La contraseña actual no es correcta.", pideClaveActual: true },
          400,
        );
      }
    }

    try {
      await adminAuth().updateUser(sesion.uid, { password: nuevaClave });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/invalid-password" || code === "auth/weak-password") {
        return json(
          {
            error:
              "Esa contraseña no cumple la política del portal. Prueba con otra.",
          },
          400,
        );
      }
      throw err;
    }

    // `setCustomUserClaims` REEMPLAZA el objeto completo: se leen los claims
    // actuales y se cambian solo el de la clave, o la cuenta perdería
    // `portal`, `portalOrgId` y `trabajadorId` y se quedaría sin acceso.
    // Los de la identidad se vuelven a poner desde la sesión (verificada), por
    // si el usuario no tuviera claims guardados.
    await adminAuth().setCustomUserClaims(sesion.uid, {
      ...claims,
      portal: true,
      portalOrgId: sesion.organizationId,
      trabajadorId: sesion.trabajadorId,
      debeCambiarClave: false,
    });

    // Revoca las sesiones abiertas: con la clave nueva hay que entrar de nuevo.
    await adminAuth().revokeRefreshTokens(sesion.uid);

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "portal_trabajador",
      entidadId: sesion.trabajadorId,
      accion: "clave_cambiada",
      realizadoPor: sesion.uid,
      rolUsuario: "PORTAL_TRABAJADOR",
      // Solo la longitud: la contraseña nunca se escribe en ningún registro.
      valorNuevo: { longitudClave: nuevaClave.length },
      motivo: "El trabajador cambió su contraseña del portal",
      ipCliente: getClientIp(request),
    });

    return json({
      ok: true,
      mensaje: "Tu contraseña quedó actualizada. Entra de nuevo con la nueva.",
    });
  } catch (error) {
    console.error("[api/portal/clave] Error:", error);
    return json(
      { error: "No pudimos cambiar tu contraseña. Inténtalo de nuevo." },
      500,
    );
  }
}
