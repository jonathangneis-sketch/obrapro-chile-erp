/**
 * OBRAPRO CHILE — Verificación de sesión para rutas API (server-only).
 *
 * Centraliza el "quién eres y qué puedes hacer" de las rutas que usan Admin
 * SDK. Existe porque el Admin SDK SALTA las Firestore Rules: en una ruta API,
 * las reglas no protegen nada — la única barrera es esta verificación. Tenerla
 * repetida a mano en cada ruta es cómo se cuela una que olvidó comprobar el
 * tenant (ya pasó en este proyecto: ver la cabecera de `/api/rrhh/notificar`).
 *
 * ── Dos identidades distintas, a propósito ──────────────────────────────────
 *
 *  1. STAFF (usuarios del ERP). Su token trae `organizationId`, `role`
 *     (tenancy) y `rolAplicacion` (RBAC granular), puestos por
 *     `/api/auth/claims` tras verificar membresía server-side.
 *
 *  2. PORTAL (trabajadores). Su token trae `portal: true`, `portalOrgId` y
 *     `trabajadorId`, y **deliberadamente NO trae `organizationId`**.
 *
 * El punto 2 es la decisión de seguridad central de todo el Portal del
 * Trabajador. Si a un trabajador se le pusiera el claim `organizationId`, la
 * función `isMiembro()` de `firestore.rules` daría `true` para él y podría
 * leer, desde la consola del navegador, la nómina completa de la empresa
 * (`trabajadores`), los proyectos y todo lo que hoy protege ese helper — el
 * mismo tipo de fuga que las reglas ya corrigieron dos veces (lectura de
 * nómina vía sesión anónima, ver comentarios de `qr_tokens` y `trabajadores`).
 * Con un nombre de claim distinto, el trabajador es "autenticado pero de otro
 * espacio": no calza con ninguna regla existente y su acceso a datos ocurre
 * exclusivamente por rutas API que filtran por SU `trabajadorId`.
 */
import type { NextRequest } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { requiereCambioClave } from "@/lib/portal/clave";
import { PORTAL_SESION_MAXIMA_MS } from "@/lib/portal/sesionPortal";
import { motivoEmailNoVerificado } from "@/lib/auth/emailVerificado";
import { verificarTokenConRevocacion } from "@/lib/auth/verificacionRevocada";
import type { RolObrasPro } from "@/types/core";

/** Roles con acceso a nómina — espejo de `rolesPermitidos('liquidaciones_sueldo')` en firestore.rules. */
export const ROLES_NOMINA: RolObrasPro[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "RRHH",
  "CONTADOR",
];

export interface SesionStaff {
  uid: string;
  organizationId: string;
  role: string;
  rolAplicacion: string;
  email?: string;
}

export interface SesionPortal {
  uid: string;
  organizationId: string;
  trabajadorId: string;
  email?: string;
}

export type ResultadoSesion<T> =
  | { ok: true; sesion: T }
  | {
      ok: false;
      status: 401 | 403;
      error: string;
      /** La sesión es válida, pero debe cambiar la clave inicial antes de seguir. */
      debeCambiarClave?: boolean;
    };

export interface OpcionesSesionPortal {
  /**
   * Solo la ruta que cambia la clave puede pedir esta excepción. Sin ella,
   * una cuenta con cambio pendiente no puede leer ni firmar nada: el bloqueo
   * no depende de que el navegador respete la redirección de la pantalla.
   */
  permitirClavePendiente?: boolean;
}

/**
 * Extrae el ID token del header `Authorization: Bearer`.
 *
 * Solo del header, nunca de query string ni body: un token en la URL termina
 * en logs de servidor, en el `Referer` hacia terceros y en el historial del
 * navegador.
 */
export function extraerIdToken(req: NextRequest | Request): string | undefined {
  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return undefined;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : undefined;
}

/**
 * Verifica una sesión de STAFF del ERP y, opcionalmente, exige un rol de
 * aplicación concreto.
 *
 * Rechaza explícitamente tokens de portal aunque llegaran con claims raros:
 * un trabajador jamás debe entrar por una ruta de administración.
 */
export async function verificarSesionStaff(
  req: NextRequest | Request,
  rolesPermitidos?: readonly string[],
): Promise<ResultadoSesion<SesionStaff>> {
  const idToken = extraerIdToken(req);
  if (!idToken) {
    return { ok: false, status: 401, error: "Token de sesión requerido." };
  }

  let decoded;
  try {
    // Revocación comprobada, con caché de 60 s por uid (Parte C, punto 3): si la
    // sesión fue revocada (despido, robo de equipo), el token deja de servir en
    // cuanto pasa la ventana, en vez de seguir válido hasta que expire por su
    // cuenta. La caché evita pagar una consulta de red en cada request.
    decoded = await verificarTokenConRevocacion(idToken);
  } catch {
    return { ok: false, status: 401, error: "Sesión inválida o expirada." };
  }

  if (decoded.portal === true) {
    return {
      ok: false,
      status: 403,
      error: "Esta sección no está disponible para cuentas del portal.",
    };
  }

  /**
   * Correo verificado (Parte C, punto 2). La interfaz ya bloquea al usuario sin
   * verificar, pero eso es cosmético: el token se puede pedir a mano. La barrera
   * real es aquí, sobre el token verificado. Google ya viene verificado, así que
   * la regla general lo deja pasar (ver `emailVerificado.ts`).
   */
  const emailNoVerificado = motivoEmailNoVerificado(decoded);
  if (emailNoVerificado) {
    return { ok: false, status: 403, error: emailNoVerificado };
  }

  const organizationId = decoded.organizationId as string | undefined;
  if (!organizationId) {
    return {
      ok: false,
      status: 403,
      error: "Tu cuenta no tiene una organización activa.",
    };
  }

  const rolAplicacion = (decoded.rolAplicacion as string | undefined) ?? "";
  if (rolesPermitidos && !rolesPermitidos.includes(rolAplicacion)) {
    // Fail-closed también cuando el claim falta: mismo criterio que
    // `tieneRolAplicacion()` en firestore.rules.
    return {
      ok: false,
      status: 403,
      error: "Tu rol no tiene permiso para esta operación.",
    };
  }

  return {
    ok: true,
    sesion: {
      uid: decoded.uid,
      organizationId,
      role: (decoded.role as string | undefined) ?? "",
      rolAplicacion,
      email: decoded.email,
    },
  };
}

/**
 * Verifica una sesión de STAFF del ERP recibida como `idToken` en el body
 * (así lo hacen varias rutas de `/api/org/*`), no en el header.
 *
 * Añadida en la Parte C (2026-10-21) para que esas rutas dejen de verificar a
 * mano con `adminAuth().verifyIdToken(token)` —que omitía `checkRevoked` y no
 * comprobaba el correo verificado—. Reúne aquí las tres reglas:
 *   1. Token de staff, no de portal.
 *   2. `checkRevoked = true`.
 *   3. Correo verificado (salvo Google/anónimo/portal).
 */
export async function verificarSesionStaffPorIdToken(
  idToken: string,
  rolesPermitidos?: readonly string[],
): Promise<ResultadoSesion<SesionStaff>> {
  if (!idToken) {
    return { ok: false, status: 401, error: "Token de sesión requerido." };
  }

  let decoded;
  try {
    decoded = await verificarTokenConRevocacion(idToken);
  } catch {
    return { ok: false, status: 401, error: "Sesión inválida o expirada." };
  }

  if (decoded.portal === true) {
    return {
      ok: false,
      status: 403,
      error: "Esta sección no está disponible para cuentas del portal.",
    };
  }

  const emailNoVerificado = motivoEmailNoVerificado(decoded);
  if (emailNoVerificado) {
    return { ok: false, status: 403, error: emailNoVerificado };
  }

  const rolAplicacion = (decoded.rolAplicacion as string | undefined) ?? "";
  if (rolesPermitidos && !rolesPermitidos.includes(rolAplicacion)) {
    return {
      ok: false,
      status: 403,
      error: "Tu rol no tiene permiso para esta operación.",
    };
  }

  return {
    ok: true,
    sesion: {
      uid: decoded.uid,
      organizationId: (decoded.organizationId as string | undefined) ?? "",
      role: (decoded.role as string | undefined) ?? "",
      rolAplicacion,
      email: decoded.email,
    },
  };
}

/**
 * Verifica una sesión del PORTAL DEL TRABAJADOR.
 *
 * Exige los tres claims (`portal`, `portalOrgId`, `trabajadorId`). Si falta
 * cualquiera, se rechaza: un token a medio construir no debe dar acceso
 * parcial a documentos de remuneraciones. La sesión dura como máximo 12 horas
 * desde que se escribió la contraseña (`auth_time`), aunque el navegador siga
 * renovando el token.
 */
export async function verificarSesionPortal(
  req: NextRequest | Request,
  opciones: OpcionesSesionPortal = {},
): Promise<ResultadoSesion<SesionPortal>> {
  const idToken = extraerIdToken(req);
  if (!idToken) {
    return { ok: false, status: 401, error: "Token de sesión requerido." };
  }

  let decoded;
  try {
    decoded = await verificarTokenConRevocacion(idToken);
  } catch {
    return { ok: false, status: 401, error: "Sesión inválida o expirada." };
  }

  if (
    typeof decoded.auth_time === "number" &&
    Date.now() - decoded.auth_time * 1000 > PORTAL_SESION_MAXIMA_MS
  ) {
    return { ok: false, status: 401, error: "Tu sesión expiró. Vuelve a entrar." };
  }

  let esPortal = decoded.portal === true;
  let organizationId = decoded.portalOrgId as string | undefined;
  let trabajadorId = decoded.trabajadorId as string | undefined;

  /**
   * Suplantación de trabajador para pruebas locales.
   *
   * ⚠ ENDURECIDO 28-ago-2026. Antes bastaba con `NODE_ENV !== "production"`,
   * que es la condición equivocada para algo así: los despliegues de staging y
   * preview no siempre corren con NODE_ENV=production, y ahí esto convertía a
   * cualquier admin en un trabajador ARBITRARIO de su empresa —el primero que
   * devolviera la consulta— con acceso a sus liquidaciones y su ficha.
   *
   * Ahora exige además una variable declarada a mano
   * (`PORTAL_IMPERSONACION_DEV=1`), que nadie define por accidente. Sin ella,
   * un token de staff no obtiene sesión de portal en ningún entorno.
   */
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.PORTAL_IMPERSONACION_DEV === "1" &&
    !esPortal &&
    decoded.organizationId
  ) {
    esPortal = true;
    organizationId = decoded.organizationId as string;

    const snap = await adminDb()
      .collection("trabajadores")
      .where("organizationId", "==", organizationId)
      .limit(1)
      .get();

    if (!snap.empty) {
      trabajadorId = snap.docs[0].id;
    }
  }

  if (!esPortal || !organizationId || !trabajadorId) {
    return {
      ok: false,
      status: 403,
      error: "Esta cuenta no tiene acceso al portal del trabajador.",
    };
  }

  // El cambio de clave inicial se exige en el SERVIDOR, no solo en la pantalla.
  // Si quedara solo en el cliente, bastaría con llamar a `/api/portal/liquidaciones`
  // con el token para saltarse la redirección y seguir usando la clave que RRHH
  // conoce. La única excepción es la ruta que cambia la clave.
  if (
    !opciones.permitirClavePendiente &&
    requiereCambioClave(
      decoded as unknown as Record<string, unknown>,
      decoded.email,
    )
  ) {
    return {
      ok: false,
      status: 403,
      error:
        "Antes de continuar debes cambiar la contraseña inicial que te entregó Recursos Humanos.",
      debeCambiarClave: true,
    };
  }

  return {
    ok: true,
    sesion: {
      uid: decoded.uid,
      organizationId,
      trabajadorId,
      email: decoded.email,
    },
  };
}
