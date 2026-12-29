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
import { generarClaveInicial } from "@/lib/auth/claveInicial";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { normalizarRut } from "@/lib/rut";
import { enviarEmailInvitacionPortal } from "@/lib/services/email/portalTrabajador";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { cuentasValidasPorRut } from "@/lib/services/portalCuentaRutService";

export type MotivoRechazoPortal =
  | "trabajador_no_encontrado"
  | "email_invalido"
  | "email_pertenece_a_staff"
  | "email_de_otro_trabajador"
  /** El correo ya tiene una cuenta que no es del portal de ESTA organización. */
  | "email_cuenta_ajena"
  /** Ese RUT ya tiene una cuenta de portal válida en OTRA organización. */
  | "rut_con_cuenta_en_otra_organizacion"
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

/**
 * M-1 (revisión 11-dic-2026): ¿ya hay una cuenta de portal VÁLIDA de OTRA
 * organización para este RUT? Si la hay, no se habilita otra: cualquier RR.HH.
 * podría "ocupar" el RUT de una persona ajena (creando una ficha con su RUT) y
 * dejar a la víctima sin poder recuperar su clave por RUT (dos cuentas válidas →
 * ambigüedad). La propia organización sí puede re-habilitar su cuenta.
 */
async function rutTieneCuentaEnOtraOrganizacion(
  rutCrudo: string | undefined,
  organizationId: string,
): Promise<boolean> {
  const rutCanonico = normalizarRut(rutCrudo);
  if (!rutCanonico) return false; // RUT inválido: lo rechazan las demás reglas
  const cuentas = await cuentasValidasPorRut(rutCanonico);
  return cuentas.some((c) => c.ficha.organizationId !== organizationId);
}

/** ¿El error es "ese usuario ya no existe"? (cuenta borrada a mano en Firebase) */
function esUsuarioInexistente(err: unknown): boolean {
  return (err as { code?: string })?.code === "auth/user-not-found";
}

/**
 * Cierra la cuenta de portal ANTERIOR del trabajador cuando se habilita una
 * distinta (por ejemplo: primero entró por RUT y después se le habilitó con
 * un correo).
 *
 * Sin esto quedaban DOS identidades activas para la misma persona: la vieja
 * seguía con los claims `{ portal, trabajadorId }` y por lo tanto seguía viendo
 * las liquidaciones. Además, «revocar» solo deshabilitaba la cuenta que
 * estaba vinculada, no la otra: el acceso revocado no se revocaba.
 *
 * Se deshabilita ANTES de publicar la nueva vinculación, y si la cuenta
 * anterior no se puede cerrar la operación falla: preferimos que RRHH lo
 * vuelva a intentar antes que dejar dos puertas abiertas.
 */
async function cerrarCuentaAnterior(
  uidAnterior: string | undefined,
  uidNuevo: string,
): Promise<boolean> {
  if (!uidAnterior || uidAnterior === uidNuevo) return false;
  try {
    await adminAuth().updateUser(uidAnterior, { disabled: true });
  } catch (err) {
    // Si la cuenta ya no existe, no hay nada que cerrar.
    if (esUsuarioInexistente(err)) return false;
    throw err;
  }
  try {
    await adminAuth().revokeRefreshTokens(uidAnterior);
  } catch (err) {
    // La cuenta ya quedó deshabilitada: los tokens no sirven aunque no se
    // revocaran. No vale la punto fallar la habilitación por esto.
    console.error(
      `[portalTrabajadorService] No se pudieron revocar los tokens de la cuenta anterior ${uidAnterior}:`,
      err,
    );
  }
  return true;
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
    if (
      trabajador.estado === "inactivo" ||
      trabajador.estado === "suspendido"
    ) {
      return { ok: false, motivo: "trabajador_inactivo" };
    }

    if (await rutTieneCuentaEnOtraOrganizacion(trabajador.rut, input.organizationId)) {
      return { ok: false, motivo: "rut_con_cuenta_en_otra_organizacion" };
    }

    const empresa = await liquidacionAdminRepository.getOrganizacion(
      input.organizationId,
    );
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
      // M-3 (revisión 11-dic-2026): solo se reutiliza una cuenta que YA es el
      // portal de ESTE trabajador en ESTA organización. Un correo que existe en
      // Auth sin esos claims (usuario recién registrado, cuenta deshabilitada por
      // el equipo, portal de otra empresa) es una identidad ajena: no se
      // rehabilita, no se le reemplazan los claims y no se devuelve un enlace de
      // restablecimiento de una cuenta que no es de este portal.
      if (
        claims.portal !== true ||
        claims.portalOrgId !== input.organizationId ||
        claims.trabajadorId !== input.trabajadorId
      ) {
        return { ok: false, motivo: "email_cuenta_ajena" };
      }
    }

    const nombreCompleto =
      `${trabajador.nombres} ${trabajador.apellidos}`.trim();

    const usuario =
      existente ??
      (await adminAuth().createUser({
        email,
        emailVerified: false,
        password: secretoInicial(),
        displayName: nombreCompleto,
        disabled: false,
      }));

    // Una cuenta que estaba revocada (deshabilitada) se rehabilita al volver
    // a invitar: antes la re-invitación generaba el enlace de activación pero
    // dejaba la cuenta deshabilitada, así que el trabajador no podía entrar
    // aunque RRHH lo creyera resuelto.
    if (existente) {
      await adminAuth().updateUser(usuario.uid, {
        disabled: false,
        displayName: nombreCompleto,
      });
    }

    // Si el trabajador tenía otra cuenta de portal activa (por ejemplo la
    // creada por RUT), se cierra ANTES de publicar esta: dos identidades
    // vivas para la misma persona son dos puertas abiertas a sus documentos.
    const cuentaAnteriorCerrada = await cerrarCuentaAnterior(
      trabajador.portalUid,
      usuario.uid,
    );

    await adminAuth().setCustomUserClaims(usuario.uid, {
      portal: true,
      portalOrgId: input.organizationId,
      trabajadorId: input.trabajadorId,
      // Por invitación el trabajador define su propia contraseña con el enlace
      // de un solo uso: no hay clave inicial que cambiar.
      debeCambiarClave: false,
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
      valorNuevo: {
        portalUid: usuario.uid,
        email,
        correoEnviado: envio.ok,
        cuentaAnteriorCerrada,
      },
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
   *
   * Crea un correo sintético (rut@portal.obrapro.cl) y una clave inicial
   * ALEATORIA de 8 caracteres, que se muestra una sola vez a RRHH.
   *
   * Antes la clave inicial eran los primeros dígitos del RUT: no era un
   * secreto (está en la ficha, en el contrato y en la credencial de la obra),
   * así que quien conociera el RUT de un compañero podía entrar a ver sus
   * liquidaciones. Ahora la clave es aleatoria y el claim
   * `debeCambiarClave` obliga al trabajador a cambiarla en su primera
   * sesión; mientras no lo haga, el servidor no le entrega ningún dato.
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

    if (
      trabajador.estado === "inactivo" ||
      trabajador.estado === "suspendido"
    ) {
      return { ok: false, motivo: "trabajador_inactivo" };
    }
    if (!trabajador.rut) {
      return { ok: false, motivo: "trabajador_sin_rut" };
    }

    // Un solo validador de RUT en todo el ERP (Parte A): antes esta rama metía
    // su propia comprobación (`length < 6`), así que un RUT con el dígito
    // verificador malo habilitaba una cuenta sintética con un identificador
    // imposible de canjear desde el login —`loginPortal.ts` sí exige el DV— y
    // el trabajador quedaba encerrado sin que nadie supiera por qué.
    const rutCanonico = normalizarRut(trabajador.rut);
    if (!rutCanonico) {
      return { ok: false, motivo: "rut_invalido" };
    }
    const rutLimpio = rutCanonico.replace(/[^0-9K]/gi, "").toUpperCase();

    // M-1: no se ocupa el RUT de otra organización (ver arriba).
    if (await rutTieneCuentaEnOtraOrganizacion(trabajador.rut, input.organizationId)) {
      return { ok: false, motivo: "rut_con_cuenta_en_otra_organizacion" };
    }

    // La cuenta sintética se arma con la forma COMPACTA del RUT (sin guion) para
    // coincidir exactamente con la que resuelve `loginPortal.ts`:
    // `123456785@portal.obrapro.cl`.
    const emailSintetico = `${rutLimpio}@portal.obrapro.cl`.toLowerCase();
    // Aleatoria, no derivada del RUT: es una contraseña, no un identificador.
    const claveInicial = generarClaveInicial();

    const existente = await buscarUsuarioPorEmail(emailSintetico);

    if (existente) {
      const claims = (existente.customClaims ?? {}) as Record<string, unknown>;
      // Si el correo ya es de un usuario del ERP, no podemos usarlo
      if (claims.organizationId) {
        return { ok: false, motivo: "email_pertenece_a_staff" };
      }
      // Recontratación: mismo RUT, misma empresa y el acceso de la ficha anterior
      // ya revocado (cuenta deshabilitada). La cuenta pasa a la ficha nueva.
      const recontratado =
        existente.disabled === true &&
        claims.portal === true &&
        claims.portalOrgId === input.organizationId;
      // Con la otra ficha aún habilitada no se reasigna: primero se revoca.
      if (claims.trabajadorId && claims.trabajadorId !== input.trabajadorId && !recontratado) {
        return { ok: false, motivo: "rut_duplicado" };
      }
      // M-3: una cuenta con este correo sintético que no es el portal de ESTE
      // trabajador en ESTA organización no se rehabilita ni se le cambia la clave.
      if (
        claims.portal !== true ||
        claims.portalOrgId !== input.organizationId ||
        (claims.trabajadorId !== input.trabajadorId && !recontratado)
      ) {
        return { ok: false, motivo: "rut_duplicado" };
      }
      // Restablecimiento de clave: se genera una nueva aleatoria y la cuenta
      // queda rehabilitada (puede venir deshabilitada por una revocación).
      await adminAuth().updateUser(existente.uid, {
        password: claveInicial,
        disabled: false,
        displayName: `${trabajador.nombres} ${trabajador.apellidos}`.trim(),
      });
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

    // Cierra la cuenta de portal que tuviera antes (por ejemplo, la creada con
    // un correo): sin esto quedarían dos cuentas activas de la misma persona.
    const cuentaAnteriorCerrada = await cerrarCuentaAnterior(
      trabajador.portalUid,
      usuario.uid,
    );

    await adminAuth().setCustomUserClaims(usuario.uid, {
      portal: true,
      portalOrgId: input.organizationId,
      trabajadorId: input.trabajadorId,
      // La clave inicial se entrega a RRHH para que se la comunique al
      // trabajador: ese debe cambiarla en su primera sesión.
      debeCambiarClave: true,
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
      valorNuevo: {
        portalUid: usuario.uid,
        email: emailSintetico,
        cuentaAnteriorCerrada,
      },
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
   *
   * Además suelta el vínculo con la ficha (`portalUid`), para que la tarjeta
   * de RRHH deje de decir «Habilitado» cuando en realidad el acceso está
   * cortado.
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

    try {
      await adminAuth().updateUser(trabajador.portalUid, { disabled: true });
      await adminAuth().revokeRefreshTokens(trabajador.portalUid);
    } catch (err) {
      // Si la cuenta ya no existe en Firebase Auth, el acceso ya estaba
      // cortado: no es un error, es el estado deseado.
      if (!esUsuarioInexistente(err)) throw err;
    }

    await liquidacionAdminRepository.desvincularCuentaPortal(
      input.trabajadorId,
      input.organizationId,
    );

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
