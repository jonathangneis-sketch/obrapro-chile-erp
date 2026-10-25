/**
 * ObraPro Chile — Helper de rutas API de los asistentes.
 *
 * `crearRutaAsistente` compone, en este orden y con errores homogéneos en
 * español (nunca detalles internos):
 *
 *   1. sesión (`verifyRequestAuth`)                       → 401
 *   2. rate limit por usuario+asistente                    → 429
 *   3. rol de escritura (lector no genera)                 → 403
 *   4. permiso RBAC (`PERMISSIONS[permiso]`)               → 403
 *   5. cuerpo (zod) y `proyectoId`                         → 400
 *   6. pertenencia del proyecto (`assertAccesoProyecto`)   → 404 (no revela si existe)
 *   7. plan con IA (+ módulo opcional)                     → 402
 *   8. cuota mensual (se consume ANTES; se devuelve si el modelo falla) → 429
 *   9. handler
 *
 * El `organizationId` sale SIEMPRE del claim del token / del proyecto, nunca
 * del cuerpo. Ver LEEME.md para un ejemplo completo.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { denyIfReadOnly, verifyRequestAuth } from "@/lib/auth/apiAuth";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import {
  mensajeModuloNoIncluido,
  planIncluyeModulo,
  type ModuloPlan,
} from "@/lib/domain/billing/moduloAcceso";
import {
  consumirCuotaIA,
  devolverCuotaIA,
  exigirPlanIA,
  type EstadoCuota,
} from "./cuota";
import {
  ErrorAsistente,
  type MetadatosTrazabilidad,
  type RespuestaError,
} from "./tipos";

// `assertAccesoProyecto` y `planService` importan firebase-admin, que valida las
// variables de entorno al cargarse. Se cargan perezosamente para que importar
// `@/lib/ai/asistentes` (p. ej. en tests de dominio) no exija ese entorno.
const accesoProyecto = () => import("@/lib/auth/assertAccesoProyecto");
const servicioPlan = () => import("@/lib/services/planService");

/** Rate limit por defecto: 10 solicitudes por minuto por usuario y asistente. */
export const RATE_LIMIT_ASISTENTE = { maxRequests: 10, windowMs: 60_000 } as const;

export interface ContextoAsistente<TBody> {
  /** Request original, con el cuerpo SIN consumir (usa `req.formData()` para PDFs). */
  req: Request;
  uid: string;
  /** Organización del token (validada contra el proyecto). */
  organizationId: string;
  rolAplicacion: string | undefined;
  proyectoId: string;
  plan: string;
  /** Cuerpo validado con `esquemaBody` (o `undefined` si no se declaró). */
  body: TBody;
  /** Estado de cuota tras consumir (null si `consumoCuota` es 0). */
  cuota: EstadoCuota | null;
  /** Consume consultas adicionales (p. ej. un lote de varias llamadas al modelo). */
  consumirCuotaExtra(cantidad: number): Promise<EstadoCuota>;
  /** `creadoPor` / `creadoEn` listos para la trazabilidad del resultado. */
  trazabilidadBase(): Pick<MetadatosTrazabilidad, "creadoPor" | "creadoEn">;
}

export interface ConfigRutaAsistente<TBody> {
  /** Slug del asistente: llave de cuota y de rate limit. */
  asistente: string;
  /** Clave de `PERMISSIONS` (src/lib/domain/rbac/permissions.ts), p. ej. `"proyectos"`. */
  permiso: string;
  /** Módulo de plan adicional que debe estar contratado (p. ej. `"abastecimiento"`). */
  modulo?: ModuloPlan;
  /** Esquema del cuerpo JSON. Sin esquema, el handler lee el body por su cuenta. */
  esquemaBody?: z.ZodType<TBody>;
  /**
   * Cómo obtener el `proyectoId`. Por defecto: parámetro de ruta `proyectoId`
   * o `id`, luego `?proyectoId=`, luego `proyectoId` en el JSON o en el form-data.
   */
  proyectoId?: (req: Request, params: Record<string, string>) => string | undefined | Promise<string | undefined>;
  /** Consultas de IA que consume la solicitud (por defecto 1; 0 = no usa IA, solo exige plan). */
  consumoCuota?: number;
  /** Si la ruta solo LEE (GET): el rol `lector` puede usarla. Por defecto `false`. */
  soloLectura?: boolean;
  rateLimit?: { maxRequests: number; windowMs: number };
  handler(ctx: ContextoAsistente<TBody>): Promise<Response | object> | Response | object;
}

type ContextoRuta = {
  params?: Promise<Record<string, string>> | Record<string, string>;
};

/**
 * Forma que exige el generador de rutas de Next 16 para el segundo argumento:
 * obligatorio y con `params` como promesa. Se declara como última sobrecarga
 * para que `Parameters<>` la elija al validar la ruta exportada.
 */
type ContextoRutaNext = { params: Promise<Record<string, string>> };

function respuestaError(
  codigo: RespuestaError["codigo"],
  mensaje: string,
  status: number,
  cabeceras?: Record<string, string>,
): NextResponse {
  const cuerpo: RespuestaError = { error: mensaje, codigo };
  return NextResponse.json(cuerpo, { status, headers: cabeceras });
}

/** Convierte cualquier error en una respuesta homogénea sin filtrar detalles. */
export function errorAResponse(err: unknown, etiqueta: string): NextResponse {
  if (err instanceof ErrorAsistente) {
    if (err.detalleInterno) console.error(`[${etiqueta}] ${err.codigo}: ${err.detalleInterno}`);
    return respuestaError(
      err.codigo,
      err.message,
      err.status,
      err.reintentarEnSeg ? { "Retry-After": String(err.reintentarEnSeg) } : undefined,
    );
  }
  if (err instanceof z.ZodError) {
    const campo = err.issues[0]?.path.join(".");
    return respuestaError(
      "solicitud_invalida",
      campo ? `Solicitud inválida: revisa el campo "${campo}".` : "Solicitud inválida.",
      400,
    );
  }
  console.error(`[${etiqueta}] Error no controlado:`, err);
  return respuestaError("error_interno", "Ocurrió un error interno. Intenta de nuevo.", 500);
}

/** Traduce el error (con mensaje interno) de `assertAccesoProyecto` a uno seguro. */
function errorDeAccesoProyecto(err: unknown): ErrorAsistente {
  const msg = err instanceof Error ? err.message : "";
  if (/^Falta el identificador/.test(msg)) {
    return new ErrorAsistente("solicitud_invalida", "Falta el identificador del proyecto.");
  }
  if (/sin organización asociada|falta token/i.test(msg)) {
    return new ErrorAsistente("sin_permiso", "Tu sesión no tiene una organización asociada.");
  }
  if (/se requiere uno de estos roles/i.test(msg)) {
    return new ErrorAsistente("sin_permiso", "No tienes permiso para usar este asistente.");
  }
  // "no encontrado", "otra organización", "sin organización asignada": mismo
  // mensaje para no revelar si el proyecto existe en otra empresa.
  return new ErrorAsistente("proyecto_no_encontrado", "Proyecto no encontrado.", {
    detalleInterno: msg,
  });
}

async function resolverProyectoId<TBody>(
  req: Request,
  params: Record<string, string>,
  config: ConfigRutaAsistente<TBody>,
): Promise<string | undefined> {
  if (config.proyectoId) return config.proyectoId(req, params);
  if (params.proyectoId) return params.proyectoId;
  if (params.id) return params.id;
  const q = new URL(req.url).searchParams.get("proyectoId");
  if (q) return q;
  const tipo = req.headers.get("content-type") ?? "";
  try {
    if (tipo.includes("application/json")) {
      const j = (await req.clone().json()) as { proyectoId?: unknown };
      return typeof j?.proyectoId === "string" ? j.proyectoId : undefined;
    }
    if (tipo.includes("multipart/form-data")) {
      const f = await req.clone().formData();
      const v = f.get("proyectoId");
      return typeof v === "string" ? v : undefined;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Crea el handler (`POST`/`GET`) de una ruta de asistente. Ejemplo:
 *
 * ```ts
 * export const maxDuration = 60;
 * export const POST = crearRutaAsistente({
 *   asistente: "revisor-contratos",
 *   permiso: "proyectos",
 *   esquemaBody: z.object({ proyectoId: z.string().min(1), documentoIds: z.array(z.string()) }),
 *   async handler({ body, uid, organizationId, proyectoId, trazabilidadBase }) {
 *     …
 *     return { ok: true, resultado };
 *   },
 * });
 * ```
 */
export function crearRutaAsistente<TBody = undefined>(
  config: ConfigRutaAsistente<TBody>,
) {
  const etiqueta = `asistentes/${config.asistente}`;

  // Sobrecargas: las pruebas llaman al handler con un solo argumento, mientras
  // que Next 16 exige que el segundo parámetro sea obligatorio y compatible
  // con `RouteContext`. `Parameters<>` se queda con la última sobrecarga, así
  // que el generador de tipos de Next ve el contexto obligatorio.
  async function ruta(req: Request): Promise<Response>;
  async function ruta(req: Request, contexto: ContextoRuta): Promise<Response>;
  async function ruta(req: Request, contexto: ContextoRutaNext): Promise<Response>;
  async function ruta(
    req: Request,
    contexto?: ContextoRuta,
  ): Promise<Response> {
    let uid: string | undefined;
    let organizationId: string | undefined;
    let mes: string | undefined;
    let consumido = 0;

    try {
      // 1. Sesión
      const auth = await verifyRequestAuth(req);
      if (auth.error !== null) return auth.error;
      uid = auth.uid;

      // 2. Rate limit (barato; antes de tocar Firestore)
      const rl = config.rateLimit ?? RATE_LIMIT_ASISTENTE;
      const lim = await checkRateLimit(`asistente:${config.asistente}:${auth.uid}:${getClientIp(req)}`, rl);
      if (!lim.allowed) {
        const seg = Math.max(1, Math.ceil(lim.resetInMs / 1000));
        throw new ErrorAsistente(
          "demasiadas_solicitudes",
          `Demasiadas solicitudes. Intenta de nuevo en ${seg} segundos.`,
          { reintentarEnSeg: seg },
        );
      }

      // 3. Solo lectura
      if (!config.soloLectura) {
        const bloqueo = denyIfReadOnly(auth.role);
        if (bloqueo) {
          throw new ErrorAsistente("solo_lectura", "Tu rol es de solo lectura: no puedes generar con el asistente.");
        }
      }

      // 4. Permiso RBAC (fail-closed: permiso desconocido o rol ausente → 403)
      const rolesOk = PERMISSIONS[config.permiso];
      if (!rolesOk) {
        throw new ErrorAsistente("sin_permiso", "No tienes permiso para usar este asistente.", {
          detalleInterno: `Permiso desconocido en la configuración de la ruta: "${config.permiso}"`,
        });
      }
      if (!auth.rolAplicacion || !(rolesOk as readonly string[]).includes(auth.rolAplicacion)) {
        throw new ErrorAsistente("sin_permiso", "No tienes permiso para usar este asistente.");
      }

      // 5. Cuerpo y proyectoId
      const params = (await contexto?.params) ?? {};
      let body: TBody = undefined as TBody;
      if (config.esquemaBody) {
        let crudo: unknown;
        try {
          crudo = await req.clone().json();
        } catch {
          throw new ErrorAsistente("solicitud_invalida", "El cuerpo de la solicitud no es JSON válido.");
        }
        body = config.esquemaBody.parse(crudo);
      }
      const proyectoId = (await resolverProyectoId(req, params, config))?.trim();
      if (!proyectoId) {
        throw new ErrorAsistente("solicitud_invalida", "Falta el identificador del proyecto.");
      }

      // 6. Pertenencia del proyecto a la organización del token
      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      let acceso;
      try {
        acceso = await (await accesoProyecto()).assertAccesoProyecto(token, proyectoId);
      } catch (err) {
        throw errorDeAccesoProyecto(err);
      }
      organizationId = acceso.organizationId;

      // 7. Plan (IA + módulo opcional) y 8. cuota
      const plan = await (await servicioPlan()).getActivePlan(organizationId);
      let cuota: EstadoCuota | null = null;
      const aConsumir = config.consumoCuota ?? 1;
      const asistente = config.asistente;
      const orgId = organizationId;
      const uidActual = auth.uid;

      if (config.modulo && !planIncluyeModulo(plan, config.modulo)) {
        throw new ErrorAsistente("modulo_no_incluido", mensajeModuloNoIncluido(config.modulo));
      }
      const consumir = async (cantidad: number) => {
        const estado = await consumirCuotaIA({
          organizationId: orgId,
          plan,
          asistente,
          uid: uidActual,
          cantidad,
        });
        mes = estado.mes;
        consumido += cantidad;
        return estado;
      };
      if (aConsumir > 0) cuota = await consumir(aConsumir);
      else exigirPlanIA(plan); // sin consumo, la ruta igual exige plan con IA

      // 9. Handler
      const ctx: ContextoAsistente<TBody> = {
        req,
        uid: auth.uid,
        organizationId,
        rolAplicacion: auth.rolAplicacion,
        proyectoId,
        plan,
        body,
        cuota,
        consumirCuotaExtra: async (n) => {
          cuota = await consumir(n);
          return cuota;
        },
        trazabilidadBase: () => ({ creadoPor: uidActual, creadoEn: new Date().toISOString() }),
      };
      const resultado = await config.handler(ctx);
      return resultado instanceof Response ? resultado : NextResponse.json(resultado);
    } catch (err) {
      if (err instanceof ErrorAsistente && err.reembolsaCuota && consumido > 0 && uid && organizationId) {
        await devolverCuotaIA({
          organizationId,
          asistente: config.asistente,
          uid,
          cantidad: consumido,
          mes,
        });
      }
      return errorAResponse(err, etiqueta);
    }
  }

  return ruta;
}
