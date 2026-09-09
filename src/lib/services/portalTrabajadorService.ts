/**
 * OBRAPRO CHILE — Alta y baja de cuentas del Portal del Trabajador.
 *
 * SERVER-ONLY (Admin SDK). Crea para cada trabajador una identidad de Firebase
 * Auth SEPARADA de las cuentas de staff del ERP.
 *
 * ── Por qué una identidad separada y no un usuario más ──────────────────────
 * La cuenta del trabajador NO se agrega a `organizaciones/{orgId}.members` y NO
 * recibe el claim `organizationId`. Recibe `{ portal: true, portalOrgId,
 * trabajadorId }`. Ese detalle es lo que impide que el portal se convierta en
 * una puerta trasera al ERP: `isMiembro()` en `firestore.rules` compara contra
 * `organizationId`, así que un token de portal no calza con ninguna regla y
 * Firestore le niega TODO desde el cliente. Sus datos llegan únicamente por
 * rutas API que filtran por su propio `trabajadorId` (ver `apiSession.ts`).
 *
 * Nunca se envía una contraseña por correo: la cuenta se crea con un secreto
 * aleatorio que nadie conoce y el trabajador define la suya con un enlace de un
 * solo uso emitido por Firebase.
 */
import { randomBytes } from "node:crypto";
import { adminAuth } from "@/lib/firebaseAdmin";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { enviarEmailInvitacionPortal } from "@/lib/services/email/portalTrabajador";
import { registrarAuditoria } from "@/lib/services/auditLogService";

export type MotivoRechazoPortal =
  | "trabajador_no_encontrado"
  | "email_invalido"
  | "email_pertenece_a_staff"
  | "email_de_otro_trabajador"
  | "trabajador_inactivo";

export interface InvitarPortalInput {
  trabajadorId: string;
  organizationId: string;
  email: string;
  actorUid: string;
  actorRol?: string;
  appOrigin: string;
  ipCliente?: string;
}

export interface InvitarPortalResultado {
  ok: boolean;
  motivo?: MotivoRechazoPortal;
  portalUid?: string;
  correoEnviado?: boolean;
  errorCorreo?: string;
  /** Solo se devuelve si el correo no pudo enviarse, para que RRHH lo entregue
   *  por otro medio. Nunca se registra en logs ni en la bitácora. */
  linkActivacion?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Contraseña inicial que nadie conoce — el trabajador define la suya por enlace. */
function secretoInicial(): string {
  return `${randomBytes(24).toString("base64url")}Aa1!`;
}

async function buscarUsuarioPorEmail(email: string) {
  try {
    return await adminAuth().getUserByEmail(email);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "auth/user-not-found") return null;
    throw err;
  }
}

export const portalTrabajadorService = {
  /**
   * Habilita (o re-invita) el portal de un trabajador.
   *
   * Es idempotente: llamarlo dos veces sobre el mismo trabajador reutiliza la
   * cuenta existente y reenvía el enlace de activación, en vez de crear una
   * segunda identidad para la misma persona.
   */
  async invitar(input: InvitarPortalInput): Promise<InvitarPortalResultado> {
    const email = input.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return { ok: false, motivo: "email_invalido" };
    }

    const trabajador = await liquidacionAdminRepository.getTrabajador(
      input.trabajadorId,
      input.organizationId,
    );
    if (!trabajador) return { ok: false, motivo: "trabajador_no_encontrado" };

    // Un trabajador finiquitado conserva el derecho a consultar sus documentos
    // históricos, así que "finiquitado" NO bloquea el acceso. Sí se bloquea
    // "inactivo"/"suspendido": son estados administrativos en curso donde RRHH
    // debería resolver la situación antes de dar acceso nuevo.
    if (trabajador.estado === "inactivo" || trabajador.estado === "suspendido") {
      return { ok: false, motivo: "trabajador_inactivo" };
    }

    const empresa = await liquidacionAdminRepository.getOrganizacion(input.organizationId);
    const existente = await buscarUsuarioPorEmail(email);

    if (existente) {
      const claims = (existente.customClaims ?? {}) as Record<string, unknown>;

      // Si el correo ya es de un usuario del ERP, NO se le puede pisar los
      // claims: hacerlo lo expulsaría de su propia organización y le daría, en
      // cambio, una identidad de portal. Se rechaza y se pide otro correo.
      if (claims.organizationId) {
        return { ok: false, motivo: "email_pertenece_a_staff" };
      }
      // Y si ya es el portal de OTRA persona, tampoco se reasigna: dos
      // trabajadores compartiendo cuenta significa que uno ve las
      // remuneraciones del otro.
      if (claims.trabajadorId && claims.trabajadorId !== input.trabajadorId) {
        return { ok: false, motivo: "email_de_otro_trabajador" };
      }
    }

    const usuario =
      existente ??
      (await adminAuth().createUser({
        email,
        emailVerified: false,
        password: secretoInicial(),
        displayName: `${trabajador.nombres} ${trabajador.apellidos}`.trim(),
        disabled: false,
      }));

    await adminAuth().setCustomUserClaims(usuario.uid, {
      portal: true,
      portalOrgId: input.organizationId,
      trabajadorId: input.trabajadorId,
    });

    const portalUrl = `${input.appOrigin.replace(/\/+$/, "")}/portal`;
    const link = await adminAuth().generatePasswordResetLink(email, {
      url: `${portalUrl}/login`,
    });

    const envio = await enviarEmailInvitacionPortal({
      destinatario: email,
      trabajadorNombre: `${trabajador.nombres} ${trabajador.apellidos}`.trim(),
      organizacionNombre: empresa.nombre,
      link,
      portalUrl,
    });

    await liquidacionAdminRepository.vincularCuentaPortal(input.trabajadorId, {
      portalUid: usuario.uid,
      portalEmail: email,
      portalInvitadoEn: new Date().toISOString(),
    });

    await registrarAuditoria({
      organizationId: input.organizationId,
      entidad: "portal_trabajador",
      entidadId: input.trabajadorId,
      accion: existente ? "reinvitado" : "habilitado",
      realizadoPor: input.actorUid,
      rolUsuario: input.actorRol,
      // El enlace de activación NUNCA entra a la bitácora: quien pudiera leer
      // la auditoría podría tomar posesión de la cuenta del trabajador.
      valorNuevo: { portalUid: usuario.uid, email, correoEnviado: envio.ok },
      motivo: `Acceso al portal habilitado para ${trabajador.rut}`,
      ipCliente: input.ipCliente,
    });

    return {
      ok: true,
      portalUid: usuario.uid,
      correoEnviado: envio.ok,
      errorCorreo: envio.ok ? undefined : envio.error,
      linkActivacion: envio.ok ? undefined : link,
    };
  },

  /**
   * Habilita el portal para un trabajador usando su RUT como identificador base,
   * sin depender de un correo electrónico personal.
   * Crea un correo sintético (rut@portal.obrapro.cl) y establece la clave inicial
   * como los primeros 4 dígitos del RUT.
   */
  async habilitarPorRut(input: {
    trabajadorId: string;
    organizationId: string;
    actorUid: string;
    actorRol?: string;
    ipCliente?: string;
  }): Promise<{ ok: boolean; motivo?: string; claveInicial?: string }> {
    const trabajador = await liquidacionAdminRepository.getTrabajador(
      input.trabajadorId,
      input.organizationId,
    );
    if (!trabajador) return { ok: false, motivo: "trabajador_no_encontrado" };

    if (trabajador.estado === "inactivo" || trabajador.estado === "suspendido") {
      return { ok: false, motivo: "trabajador_inactivo" };
    }
    if (!trabajador.rut) {
      return { ok: false, motivo: "trabajador_sin_rut" };
    }

    const rutLimpio = trabajador.rut.replace(/[^0-9Kk]/g, "").toUpperCase();
    if (rutLimpio.length < 6) {
      return { ok: false, motivo: "rut_invalido" };
    }

    const emailSintetico = `${rutLimpio}@portal.obrapro.cl`.toLowerCase();
    const claveInicial = rutLimpio.substring(0, 6);

    const existente = await buscarUsuarioPorEmail(emailSintetico);

    if (existente) {
      const claims = (existente.customClaims ?? {}) as Record<string, unknown>;
      // Si el correo ya es de un usuario del ERP, no podemos usarlo
      if (claims.organizationId) {
        return { ok: false, motivo: "email_pertenece_a_staff" };
      }
      // Si ya es el portal de otra persona (RUT duplicado?)
      if (claims.trabajadorId && claims.trabajadorId !== input.trabajadorId) {
        return { ok: false, motivo: "rut_duplicado" };
      }
      // Actualizamos la contraseña para asegurarnos de que sea la conocida
      await adminAuth().updateUser(existente.uid, { password: claveInicial, disabled: false });
    }

    const usuario =
      existente ??
      (await adminAuth().createUser({
        email: emailSintetico,
        emailVerified: true,
        password: claveInicial,
        displayName: `${trabajador.nombres} ${trabajador.apellidos}`.trim(),
        disabled: false,
      }));

    await adminAuth().setCustomUserClaims(usuario.uid, {
      portal: true,
      portalOrgId: input.organizationId,
      trabajadorId: input.trabajadorId,
    });

    await liquidacionAdminRepository.vincularCuentaPortal(input.trabajadorId, {
      portalUid: usuario.uid,
      portalEmail: emailSintetico,
      portalInvitadoEn: new Date().toISOString(),
    });

    await registrarAuditoria({
      organizationId: input.organizationId,
      entidad: "portal_trabajador",
      entidadId: input.trabajadorId,
      accion: existente ? "clave_restablecida_rut" : "habilitado_rut",
      realizadoPor: input.actorUid,
      rolUsuario: input.actorRol,
      valorNuevo: { portalUid: usuario.uid, email: emailSintetico },
      motivo: `Acceso al portal por RUT habilitado para ${trabajador.rut}`,
      ipCliente: input.ipCliente,
    });

    return { ok: true, claveInicial };
  },

  /**
   * Revoca el acceso al portal.
   *
   * Deshabilita la cuenta y revoca los refresh tokens para que la sesión abierta
   * en el teléfono del trabajador deje de funcionar de inmediato, no cuando
   * expire por su cuenta. No se borra la cuenta: si mañana se reactiva el
   * acceso, el historial de firmas sigue apuntando al mismo uid.
   */
  async revocar(input: {
    trabajadorId: string;
    organizationId: string;
    actorUid: string;
    actorRol?: string;
    ipCliente?: string;
  }): Promise<{ ok: boolean; motivo?: MotivoRechazoPortal }> {
    const trabajador = await liquidacionAdminRepository.getTrabajador(
      input.trabajadorId,
      input.organizationId,
    );
    if (!trabajador) return { ok: false, motivo: "trabajador_no_encontrado" };
    if (!trabajador.portalUid) return { ok: true };

    await adminAuth().updateUser(trabajador.portalUid, { disabled: true });
    await adminAuth().revokeRefreshTokens(trabajador.portalUid);

    await registrarAuditoria({
      organizationId: input.organizationId,
      entidad: "portal_trabajador",
      entidadId: input.trabajadorId,
      accion: "revocado",
      realizadoPor: input.actorUid,
      rolUsuario: input.actorRol,
      valorAnterior: { portalUid: trabajador.portalUid },
      motivo: `Acceso al portal revocado para ${trabajador.rut}`,
      ipCliente: input.ipCliente,
    });

    return { ok: true };
  },
};
