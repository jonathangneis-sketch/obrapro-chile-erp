/**
 * Ruta de asistente SIN IA: misma cadena de seguridad que `crearRutaAsistente`
 * (sesión → rate limit → solo lectura → permiso RBAC → cuerpo → proyecto de la
 * organización → handler) pero SIN exigir plan con IA ni consumir cuota.
 *
 * Existe porque `crearRutaAsistente` exige plan con IA incluso con
 * `consumoCuota: 0`, y el cálculo determinista del Lookahead debe funcionar
 * para cualquier plan (solo el resumen narrativo necesita IA). Usa las mismas
 * piezas y los mismos códigos de error; no duplica ninguna regla de negocio.
 */

import { NextResponse } from "next/server";
import type { z } from "zod";
import { denyIfReadOnly, verifyRequestAuth } from "@/lib/auth/apiAuth";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import { RATE_LIMIT_ASISTENTE, errorAResponse } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente, type MetadatosTrazabilidad } from "@/lib/ai/asistentes/tipos";

export interface ContextoRutaDeterminista<TBody> {
  req: Request;
  uid: string;
  organizationId: string;
  rolAplicacion: string | undefined;
  proyectoId: string;
  body: TBody;
  trazabilidadBase(): Pick<MetadatosTrazabilidad, "creadoPor" | "creadoEn">;
}

export interface ConfigRutaDeterminista<TBody> {
  asistente: string;
  permiso: string;
  esquemaBody?: z.ZodType<TBody>;
  /** true en GET: el rol `lector` puede usarla. */
  soloLectura?: boolean;
  rateLimit?: { maxRequests: number; windowMs: number };
  handler(ctx: ContextoRutaDeterminista<TBody>): Promise<Response | object> | Response | object;
}

function errorDeAcceso(err: unknown): ErrorAsistente {
  const msg = err instanceof Error ? err.message : "";
  if (/^Falta el identificador/.test(msg)) return new ErrorAsistente("solicitud_invalida", "Falta el identificador del proyecto.");
  if (/sin organización asociada|falta token/i.test(msg)) return new ErrorAsistente("sin_permiso", "Tu sesión no tiene una organización asociada.");
  if (/se requiere uno de estos roles/i.test(msg)) return new ErrorAsistente("sin_permiso", "No tienes permiso para usar este asistente.");
  return new ErrorAsistente("proyecto_no_encontrado", "Proyecto no encontrado.", { detalleInterno: msg });
}

export function crearRutaDeterminista<TBody = undefined>(config: ConfigRutaDeterminista<TBody>) {
  const etiqueta = `asistentes/${config.asistente}`;
  return async function ruta(req: Request): Promise<Response> {
    try {
      const auth = await verifyRequestAuth(req);
      if (auth.error !== null) return auth.error;

      const rl = config.rateLimit ?? RATE_LIMIT_ASISTENTE;
      const lim = await checkRateLimit(`asistente-det:${config.asistente}:${auth.uid}:${getClientIp(req)}`, rl);
      if (!lim.allowed) {
        const seg = Math.max(1, Math.ceil(lim.resetInMs / 1000));
        throw new ErrorAsistente("demasiadas_solicitudes", `Demasiadas solicitudes. Intenta de nuevo en ${seg} segundos.`, { reintentarEnSeg: seg });
      }
      if (!config.soloLectura && denyIfReadOnly(auth.role)) {
        throw new ErrorAsistente("solo_lectura", "Tu rol es de solo lectura: no puedes modificar datos de la obra.");
      }
      const rolesOk = PERMISSIONS[config.permiso];
      if (!rolesOk || !auth.rolAplicacion || !(rolesOk as readonly string[]).includes(auth.rolAplicacion)) {
        throw new ErrorAsistente("sin_permiso", "No tienes permiso para usar este asistente.");
      }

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
      const proyectoId = (
        new URL(req.url).searchParams.get("proyectoId") ??
        (body && typeof body === "object" && "proyectoId" in body ? String((body as { proyectoId: unknown }).proyectoId ?? "") : "")
      ).trim();
      if (!proyectoId) throw new ErrorAsistente("solicitud_invalida", "Falta el identificador del proyecto.");

      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      let acceso;
      try {
        acceso = await (await import("@/lib/auth/assertAccesoProyecto")).assertAccesoProyecto(token, proyectoId);
      } catch (err) {
        throw errorDeAcceso(err);
      }
      const uid = auth.uid;
      const resultado = await config.handler({
        req,
        uid,
        organizationId: acceso.organizationId,
        rolAplicacion: auth.rolAplicacion,
        proyectoId,
        body,
        trazabilidadBase: () => ({ creadoPor: uid, creadoEn: new Date().toISOString() }),
      });
      return resultado instanceof Response ? resultado : NextResponse.json(resultado);
    } catch (err) {
      return errorAResponse(err, etiqueta);
    }
  };
}
