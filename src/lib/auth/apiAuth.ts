/**
 * ObraPro Chile — API Auth Helper
 *
 * Centraliza la verificación JWT de Firebase para todas las rutas API protegidas.
 * Patrón: el cliente envía el ID Token en el header `Authorization: Bearer <token>`.
 *
 * Uso:
 *   import { verifyRequestAuth, withAuth } from "@/lib/auth/apiAuth";
 *
 *   // Opción A — manual (útil para rutas con lógica adicional pre-auth)
 *   const { uid, error } = await verifyRequestAuth(req);
 *   if (error) return error;
 *
 *   // Opción B — wrapper (rutas simples)
 *   export const POST = withAuth(async (req, uid) => { ... });
 */

import { verificarTokenEdge } from "@/lib/auth/verifySession";
import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";
import { NextResponse } from "next/server";
import { jwtVerify, createRemoteJWKSet } from "jose";
import type { JWTPayload } from "jose";
import { PERMISSIONS, esRolValido } from "@/lib/domain/rbac/permissions";
import { hayCredencialesAdmin } from "@/lib/infrastructure/credencialesAdmin";

// ── Singleton JWKS — se reutiliza entre invocaciones (cache HTTP interno de jose) ──
const FIREBASE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

const JWKS = createRemoteJWKSet(new URL(FIREBASE_JWKS_URL));

// ── Resultado de verificación ─────────────────────────────────────────────────────
export interface AuthResult {
  /** UID del usuario autenticado. Presente solo cuando la verificación fue exitosa. */
  uid: string;
  /**
   * organizationId del custom claim (tenancy real). undefined para usuarios
   * legacy sin claim aún. Las rutas deben preferir esto sobre orgPersonalId(uid):
   * un miembro invitado tiene un organizationId distinto de su org_{uid}.
   */
  organizationId: string | undefined;
  /** Rol de tenancy: 'owner' | 'editor' | 'lector' | undefined. Usado por Firestore Rules. */
  role: string | undefined;
  /**
   * Rol granular de aplicación (RolObrasPro) del custom claim.
   * undefined para usuarios legacy hasta que /api/auth/claims lo inyecte.
   * Solo para UI/PERMISSIONS — Firestore Rules ignora este claim.
   */
  rolAplicacion: string | undefined;
  /** Payload completo del JWT (por si se necesitan claims adicionales). */
  payload: JWTPayload;
  /** Siempre null cuando uid está presente. */
  error: null;
}

export interface AuthError {
  uid: null;
  payload: null;
  /** Respuesta 401 lista para retornar desde la ruta. */
  error: NextResponse;
}

// ── Función principal ─────────────────────────────────────────────────────────────

export interface OpcionesVerifyRequestAuth {
  /**
   * SEC-07: además de la firma, consulta si la sesión fue REVOCADA (despido,
   * robo de equipo) con la caché de 60 s de `verificarTokenConRevocacion`.
   * Se comprueba siempre que el servidor tenga credenciales Admin; sin ellas
   * (pruebas, desarrollo local) no se puede consultar y vale la firma.
   */
  comprobarRevocacion?: boolean;
  /**
   * Las sesiones ANÓNIMAS (las abre cualquiera con la clave pública de
   * Firebase) se rechazan por defecto. Solo el marcaje por QR
   * (`/api/asistencia/marcar`) las admite, y prueba la identidad con el PIN.
   */
  permitirAnonimo?: boolean;
}

/**
 * Verifica el token JWT de Firebase del request.
 *
 * @returns AuthResult con el uid si el token es válido,
 *          AuthError con una respuesta 401 lista si el token es inválido o falta.
 */
export async function verifyRequestAuth(
  req: Request,
  opciones: OpcionesVerifyRequestAuth = {},
): Promise<AuthResult | AuthError> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (!projectId) {
    // Configuración del servidor incorrecta — no exponer detalle al cliente
    return {
      uid: null,
      payload: null,
      error: NextResponse.json(
        { error: "Error de configuración del servidor." },
        { status: 500 },
      ),
    };
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      uid: null,
      payload: null,
      error: NextResponse.json(
        { error: "No autorizado. Token de acceso requerido." },
        { status: 401 },
      ),
    };
  }

  const token = authHeader.slice(7); // "Bearer ".length === 7

  try {
    // Con el emulador de Auth (solo desarrollo local) los tokens no van
    // firmados: se reusa la verificación central, que ya lo contempla.
    const { payload } =
      process.env.NODE_ENV !== "production" &&
      process.env.FIREBASE_AUTH_EMULATOR_HOST
        ? { payload: (await verificarTokenEdge(token)) ?? {} }
        : await jwtVerify(token, JWKS, {
            issuer: `https://securetoken.google.com/${projectId}`,
            audience: projectId,
          });

    const uid = payload.sub;
    if (!uid) {
      return {
        uid: null,
        payload: null,
        error: NextResponse.json(
          { error: "Token inválido: sin identificador de usuario." },
          { status: 401 },
        ),
      };
    }

    // Las cuentas del Portal del Trabajador (`portal: true`) son identidades
    // reales de Firebase Auth pero NO usuarios del ERP: nunca deben llegar a
    // las rutas que cuelgan de esta verificación (IA, geocodificación,
    // mercado público, asistentes…). Mismo criterio que `verificarSesionStaff`.
    if (payload.portal === true) {
      return {
        uid: null,
        payload: null,
        error: NextResponse.json(
          { error: "Esta sección no está disponible para cuentas del portal." },
          { status: 403 },
        ),
      };
    }

    if (!opciones.permitirAnonimo && esSesionAnonima(payload)) {
      return {
        uid: null,
        payload: null,
        error: NextResponse.json(
          { error: MENSAJE_SESION_ANONIMA },
          { status: 403 },
        ),
      };
    }

    if (opciones.comprobarRevocacion ?? hayCredencialesAdmin()) {
      // Import dinámico: sin credenciales no se carga el Admin SDK aquí.
      const { verificarTokenConRevocacion } = await import(
        "@/lib/auth/verificacionRevocada"
      );
      await verificarTokenConRevocacion(token); // lanza si fue revocado → 401
    }

    return {
      uid,
      organizationId:
        (payload.organizationId as string | undefined) ?? undefined,
      role: (payload.role as string | undefined) ?? undefined,
      rolAplicacion: (payload.rolAplicacion as string | undefined) ?? undefined,
      payload,
      error: null,
    };
  } catch {
    // No loguear el error — evita exponer detalles del token en logs
    return {
      uid: null,
      payload: null,
      error: NextResponse.json(
        { error: "No autorizado. Token inválido o expirado." },
        { status: 401 },
      ),
    };
  }
}

// ── Wrapper de conveniencia ────────────────────────────────────────────────────────

/** Contexto autenticado entregado al handler envuelto por withAuth(). */
export interface AuthContext {
  uid: string;
  /**
   * organizationId del custom claim (tenancy real). undefined para usuarios
   * legacy sin claim. SIEMPRE preferir esto sobre orgPersonalId(uid) al escopar
   * datos: un miembro invitado tiene una org distinta de su org_{uid}.
   */
  organizationId: string | undefined;
  /** Rol de tenancy: 'owner' | 'editor' | 'lector' | undefined. Firestore Rules lo usa. */
  role: string | undefined;
  /**
   * Rol granular de aplicación (RolObrasPro). Viene del custom claim inyectado
   * por /api/auth/claims. undefined para usuarios legacy. Solo para UI/PERMISSIONS.
   */
  rolAplicacion: string | undefined;
  payload: JWTPayload;
}

type AuthedHandler = (
  req: Request,
  auth: AuthContext,
) => Promise<NextResponse> | NextResponse;

/**
 * HOC que envuelve un handler de ruta verificando el JWT automáticamente.
 * Si la verificación falla, retorna 401 sin invocar el handler.
 *
 * El handler recibe el contexto autenticado completo ({ uid, organizationId,
 * payload }), no solo el uid — así las rutas nuevas escopan por el tenant real
 * del claim sin caer en el bug de derivar org_{uid}.
 *
 * @example
 * export const POST = withAuth(async (req, { uid, organizationId }) => {
 *   const tenantId = organizationId ?? orgPersonalId(uid);
 *   const body = await req.json();
 *   return NextResponse.json({ ok: true });
 * });
 */
/**
 * Retorna una respuesta 403 si el usuario tiene rol 'lector' (solo lectura).
 * Llamar al inicio de cualquier handler POST/PUT/DELETE que modifique datos.
 * Si retorna null, el acceso de escritura está permitido.
 */
export function denyIfReadOnly(role: string | undefined): NextResponse | null {
  if (role === "lector") {
    return NextResponse.json(
      { error: "No autorizado: tu rol es de solo lectura." },
      { status: 403 },
    );
  }
  return null;
}

/**
 * 403 si el rol de la persona no puede ESCRIBIR en el módulo (mismo criterio que
 * `usePermissions().canWrite` y que las reglas de Firestore). Sin organización en
 * el token es la cuenta personal de siempre: escribe solo en su propio espacio.
 */
export function denyIfSinEscritura(
  auth: { role?: string; rolAplicacion?: string; organizationId?: string },
  modulo: keyof typeof PERMISSIONS,
): NextResponse | null {
  const soloLectura = denyIfReadOnly(auth.role);
  if (soloLectura) return soloLectura;
  if (!auth.organizationId) return null;
  // Un token antiguo de DUEÑO puede no traer el rol: en su empresa es SUPER_ADMIN.
  // Para los demás no se supone nada: el rol llega al renovarse el token.
  const rol = auth.rolAplicacion || (auth.role === "owner" ? "SUPER_ADMIN" : undefined);
  const permitido =
    esRolValido(rol) && rol !== "ITO" && rol !== "CLIENTE" && PERMISSIONS[modulo].includes(rol);
  return permitido
    ? null
    : NextResponse.json(
        { error: "No autorizado: tu rol no puede modificar esta información." },
        { status: 403 },
      );
}

/**
 * Catálogo de recursos: lo escriben los roles de Proyectos y también el
 * bodeguero, que mantiene los materiales. Espejo de la pantalla del catálogo.
 */
export function denyIfSinEscrituraRecursos(
  auth: { role?: string; rolAplicacion?: string; organizationId?: string },
): NextResponse | null {
  if (auth.rolAplicacion === "BODEGUERO") return denyIfReadOnly(auth.role);
  return denyIfSinEscritura(auth, "proyectos");
}

// ── Normalización de tenancy (tenantId legado → organizationId canónico) ───────────

/**
 * Normaliza el campo de tenancy en payloads entrantes desde la API.
 *
 * Históricamente algunas rutas/clientes usaron `tenantId` como alias de
 * `organizationId` (el nombre canónico en repositories, services y Firestore
 * Rules). Este adaptador es la ÚNICA fuente de verdad para resolver el campo
 * final: descarta cualquier `tenantId`/`organizationId` que venga del body del
 * cliente y estampa el valor resuelto server-side desde el claim JWT.
 *
 * Bug real que corrige: `POST /api/resources` guardaba `tenantId` en el
 * payload, pero `ResourceService.createResource` → `ResourceRepository` leen
 * `resource.organizationId` — el campo llegaba `undefined` y la escritura en
 * `organizaciones/{undefined}/recursos` fallaba en runtime.
 */
export function withOrganizationId<T extends Record<string, unknown>>(
  payload: T,
  organizationId: string,
): Omit<T, "tenantId" | "organizationId"> & { organizationId: string } {
  const rest: Record<string, unknown> = { ...payload };
  delete rest.tenantId;
  delete rest.organizationId;
  return {
    ...(rest as Omit<T, "tenantId" | "organizationId">),
    organizationId,
  };
}

export function withAuth(handler: AuthedHandler) {
  return async (req: Request): Promise<NextResponse> => {
    const result = await verifyRequestAuth(req);
    if (result.error !== null) return result.error;
    return handler(req, {
      uid: result.uid,
      organizationId: result.organizationId,
      role: result.role,
      rolAplicacion: result.rolAplicacion,
      payload: result.payload,
    });
  };
}
