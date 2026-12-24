import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  handleApiError,
  badRequest,
  forbidden,
  tooManyRequests,
} from "@/lib/infrastructure/apiError";

/**
 * PUT /api/org/contactos
 * Body: { emailRrhh?: string, emailContacto?: string, emailAdmin?: string }
 *
 * Cambia los correos de la organización que reciben las denuncias Ley Karin,
 * las solicitudes ARCOP y los avisos de plazos legales y vencimientos
 * (`resolverDestinatarioRrhh`: emailRrhh → emailContacto → emailAdmin).
 *
 * ── Por qué existe (dic-2026, N-03) ──────────────────────────────────────────
 * Antes la pantalla "Perfil de empresa" escribía `emailRrhh` directo al
 * documento de la organización, y las Firestore Rules dejaban a cualquier
 * owner/editor hacerlo. Un JEFE_TERRENO (incluso el denunciado) podía cambiar
 * el correo y recibir las denuncias siguientes. Un rol de aplicación ADMIN o
 * RRHH también es tenencia `editor`, así que la regla no puede separarlos: las
 * reglas ahora bloquean estas tres claves al cliente y el cambio pasa por aquí.
 *
 * Autorización: solo SUPER_ADMIN, ADMIN y RRHH (rol de aplicación del token
 * verificado con revocación) y, además, miembro con tenencia owner/editor en el
 * documento REAL de la organización. La organización sale siempre del token,
 * nunca del body. Cada cambio deja registro de auditoría.
 *
 * Un valor vacío ("") borra el correo (los cron ignoran los vacíos y caen al
 * siguiente de la cadena).
 */
const ROLES_CONTACTOS_ORG = ["SUPER_ADMIN", "ADMIN", "RRHH"] as const;

const CAMPOS_CORREO = ["emailRrhh", "emailContacto", "emailAdmin"] as const;
type CampoCorreo = (typeof CAMPOS_CORREO)[number];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LARGO_MAX_CORREO = 254;

const ETIQUETAS: Record<CampoCorreo, string> = {
  emailRrhh: "El correo de RR.HH.",
  emailContacto: "El correo de contacto",
  emailAdmin: "El correo del administrador",
};

function esCorreoValido(valor: string): boolean {
  return (
    valor.length <= LARGO_MAX_CORREO &&
    EMAIL_REGEX.test(valor) &&
    !/[\u0000-\u001f\u007f<>,;"']/.test(valor)
  );
}

function textoOVacio(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export async function PUT(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`org-contactos:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) return tooManyRequests(Math.ceil(rl.resetInMs / 1000));

  const ses = await verificarSesionStaff(request, ROLES_CONTACTOS_ORG);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }
  const { uid, organizationId } = ses.sesion;

  let body: Record<string, unknown>;
  try {
    const crudo = (await request.json()) as unknown;
    if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) {
      return badRequest("Body JSON inválido.");
    }
    body = crudo as Record<string, unknown>;
  } catch {
    return badRequest("Body JSON inválido.");
  }

  // Solo se aceptan las tres claves; cualquier otra se ignora (no se escribe).
  const cambios: Partial<Record<CampoCorreo, string>> = {};
  for (const campo of CAMPOS_CORREO) {
    if (!(campo in body)) continue;
    const valor = body[campo];
    if (typeof valor !== "string") {
      return badRequest(`${ETIQUETAS[campo]} debe ser texto.`);
    }
    const limpio = valor.trim();
    if (limpio !== "" && !esCorreoValido(limpio)) {
      return badRequest(`${ETIQUETAS[campo]} no es válido.`);
    }
    cambios[campo] = limpio;
  }
  if (Object.keys(cambios).length === 0) {
    return badRequest("No hay correos para actualizar.");
  }

  try {
    const orgRef = adminDb().collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) return badRequest("Organización no encontrada.");
    const datos = (orgSnap.data() ?? {}) as Record<string, unknown>;
    const members = (datos.members ?? {}) as Record<string, string>;
    const rolTenancy = members[uid];
    if (rolTenancy !== "owner" && rolTenancy !== "editor") {
      return forbidden("No tienes permiso para cambiar los correos de la empresa.");
    }

    // Solo se escribe (y se audita) lo que realmente cambia.
    const efectivos: Partial<Record<CampoCorreo, string>> = {};
    const anterior: Partial<Record<CampoCorreo, string>> = {};
    for (const campo of CAMPOS_CORREO) {
      const nuevo = cambios[campo];
      if (nuevo === undefined) continue;
      const actual = textoOVacio(datos[campo]);
      if (actual === nuevo) continue;
      efectivos[campo] = nuevo;
      anterior[campo] = actual;
    }
    if (Object.keys(efectivos).length === 0) {
      return NextResponse.json({ ok: true, sinCambios: true });
    }

    await orgRef.set({ ...efectivos, actualizadoEn: FieldValue.serverTimestamp() }, { merge: true });

    await registrarAuditoria({
      organizationId,
      entidad: "organizacion",
      entidadId: organizationId,
      accion: "contactos_modificados",
      realizadoPor: uid,
      rolUsuario: rolTenancy,
      valorAnterior: anterior,
      valorNuevo: efectivos,
      motivo: `Correos de la organización actualizados: ${Object.keys(efectivos).join(", ")}`,
      ipCliente: ip,
    });

    return NextResponse.json({ ok: true, actualizados: Object.keys(efectivos) });
  } catch (error) {
    return handleApiError("org/contactos", error, request);
  }
}
