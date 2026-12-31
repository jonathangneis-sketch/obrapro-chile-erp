/**
 * Configuración → Integraciones (solo ADMIN / SUPER_ADMIN).
 *
 *  GET → { integraciones: [{ id, claves: { apiKey: "••••abcd" } }] }
 *  PUT → { id, values }: las claves se guardan cifradas; nunca se devuelven.
 *
 * OpenFactura tiene su propia ruta (`/api/integraciones/proveedor-dte`).
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimitAsync, API_RATE_LIMIT } from "@/lib/security/rateLimit";
import { rateLimitedResponse, badRequestResponse } from "@/lib/security/apiAuth";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import {
  CAMPOS_INTEGRACION,
  guardarIntegracion,
  listarIntegracionesPublicas,
} from "@/lib/services/integraciones/secretosIntegracion";
import { respuestaDeErrorDte } from "@/lib/services/sii/errorHttp";
import { ProveedorDTEError } from "@/lib/services/sii/proveedores/errores";
import { respuestaErrorInterno } from "@/lib/api/respuestaError";

export const runtime = "nodejs";

const ROLES_CONFIG = ["SUPER_ADMIN", "ADMIN"] as const;
const SIN_CACHE = { "Cache-Control": "private, no-store" };

const putSchema = z.object({
  id: z.string().refine((id) => Object.hasOwn(CAMPOS_INTEGRACION, id)),
  values: z.record(z.string(), z.string().max(500)),
});

/** «Falta la clave de cifrado» se explica; lo demás no sale del servidor. */
function fallo(contexto: string, err: unknown, mensaje: string): NextResponse {
  return err instanceof ProveedorDTEError
    ? respuestaDeErrorDte(err, contexto)
    : respuestaErrorInterno(contexto, err, mensaje);
}

export async function GET(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_CONFIG);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const integraciones = await listarIntegracionesPublicas(auth.sesion.organizationId);
    return NextResponse.json({ integraciones }, { headers: SIN_CACHE });
  } catch (err) {
    return fallo("api/integraciones/config GET", err, "No se pudo leer la configuración.");
  }
}

export async function PUT(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_CONFIG);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const forbidden = denyIfReadOnly(sesion.role);
  if (forbidden) return forbidden;

  const rl = await checkRateLimitAsync(`integ-config:${sesion.organizationId}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  const p = putSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return badRequestResponse("Datos de la integración inválidos.");

  try {
    await guardarIntegracion(sesion.organizationId, p.data.id, p.data.values);
    return NextResponse.json({ ok: true }, { headers: SIN_CACHE });
  } catch (err) {
    return fallo("api/integraciones/config PUT", err, "No se pudo guardar la configuración.");
  }
}
