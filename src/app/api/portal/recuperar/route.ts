/**
 * POST /api/portal/recuperar
 *
 * «Olvidé mi contraseña» del Portal del Trabajador, SOLO con el RUT.
 *
 * El trabajador escribe su RUT; el servidor busca su ficha y, si tiene un
 * correo REAL, le manda ahí un enlace de un solo uso para crear una contraseña
 * nueva. El enlace se genera con el Admin SDK y se envía por nuestro
 * propio correo: el trabajador no necesita saber con qué correo se creó su
 * cuenta.
 *
 * ── Seguridad ────────────────────────────────────────────────────────────────
 * · Respuesta ÚNICA siempre (exista o no la ficha, tenga o no correo): no se
 *   puede usar para averiguar qué RUT están registrados ni a qué correo llega.
 * · SEC-01: la ficha encontrada por RUT NO se cree: se valida contra la cuenta
 *   de Firebase Auth (claims puestos por el servidor). El enlace va al correo
 *   de ESA cuenta; solo si es sintética (sin buzón) va al correo personal/de
 *   empresa de la ficha ya validada. Si hay más de una cuenta válida para el
 *   RUT, no se envía nada y se avisa (`avisarFalla`).
 * · Dos cubetas de límite: por IP y por RUT (evita llenarle el buzón a un
 *   compañero con correos de recuperación).
 * · Si el trabajador no tiene correo registrado, no se inventa nada: la
 *   pantalla le indica que pida a Recursos Humanos restablecer su clave.
 */
import { NextRequest } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import {
  resolverIdentificadorPortal,
  rutCanonicoPortal,
} from "@/lib/portal/loginPortal";
import { resolverCuentaPortalPorRut } from "@/lib/services/portalCuentaRutService";
import { json } from "@/lib/portal/perfil/respuesta";
import {
  correoDeTrabajador,
  esCorreoSinteticoPortal,
} from "@/lib/services/email/destinatarioTrabajador";
import { enviarEnlaceRecuperacionPortal } from "@/lib/services/email/portalSeguridad";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";

const LIMITE_POR_IP = { maxRequests: 5, windowMs: 15 * 60_000 };
const LIMITE_POR_RUT = { maxRequests: 3, windowMs: 15 * 60_000 };

/** Misma respuesta para todo caso válido: no revela nada de la cuenta. */
const RESPUESTA_GENERICA = {
  ok: true,
  mensaje:
    "Si tu RUT está habilitado y tiene un correo registrado, te enviamos un enlace para crear una contraseña nueva. Si en unos minutos no llega, pídele a Recursos Humanos que la restablezca.",
};

export async function POST(request: NextRequest) {
  let body: { rut?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return json({ error: "Solicitud inválida." }, 400);
  }

  const emailSintetico = resolverIdentificadorPortal(body.rut);
  const rutCanonico = rutCanonicoPortal(body.rut);
  if (!emailSintetico || !rutCanonico) {
    return json(
      { error: "Escribe tu RUT completo, con su dígito verificador." },
      400,
    );
  }

  const ip = getClientIp(request);
  const limiteIp = await checkRateLimit(`portal-recuperar-ip:${ip}`, LIMITE_POR_IP);
  const limiteRut = await checkRateLimit(
    `portal-recuperar-rut:${rutCanonico}`,
    LIMITE_POR_RUT,
  );
  if (!limiteIp.allowed || !limiteRut.allowed) {
    return json(
      { error: "Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo." },
      429,
    );
  }

  try {
    // La ficha solo es un candidato: se acepta la que tiene una cuenta de Auth
    // creada por el servidor y vinculada a ELLA (SEC-01). Ambigüedad → nada.
    const cuenta = await resolverCuentaPortalPorRut(rutCanonico);
    if (cuenta.estado !== "ok") return json(RESPUESTA_GENERICA);

    // Destino: el correo REAL de la cuenta de Auth. Solo si la cuenta es
    // sintética (sin buzón) se usa el correo de la ficha ya verificada.
    const destino = esCorreoSinteticoPortal(cuenta.emailCuenta)
      ? correoDeTrabajador({
          emailPersonal: cuenta.ficha.emailPersonal,
          emailEmpresa: cuenta.ficha.emailEmpresa,
        })
      : cuenta.emailCuenta;
    if (!destino) return json(RESPUESTA_GENERICA);
    const ficha = cuenta.ficha;

    let enlace: string;
    try {
      const origen = resolverAppOrigin(request);
      enlace = origen
        ? await adminAuth().generatePasswordResetLink(cuenta.emailCuenta, {
            url: `${origen}/portal/login`,
          })
        : await adminAuth().generatePasswordResetLink(cuenta.emailCuenta);
    } catch {
      // Cuenta inexistente (el trabajador aún no tiene portal) o dominio no
      // autorizado: misma respuesta, sin pistas.
      return json(RESPUESTA_GENERICA);
    }

    await enviarEnlaceRecuperacionPortal(
      destino,
      ficha.nombres?.trim() || "trabajador",
      enlace,
    ).catch((err) => {
      console.warn("[api/portal/recuperar] No se pudo enviar el correo:", err);
    });
    return json(RESPUESTA_GENERICA);
  } catch (err) {
    console.error("[api/portal/recuperar] Error:", err);
    // También aquí: error interno no se distingue de éxito para no dar oráculo,
    // pero se registra.
    return json(RESPUESTA_GENERICA);
  }
}
