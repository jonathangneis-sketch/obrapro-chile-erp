/**
 * Configuración del proveedor de facturación electrónica de la organización.
 *
 *  GET → { configurado, proveedor?, ambiente?, apiKeyEnmascarada? }  (cualquier staff; NUNCA la key)
 *  PUT → guarda proveedor/ambiente/API key (solo ADMIN / SUPER_ADMIN con rol de escritura).
 *        Body: { proveedor: "openfactura", ambiente: "sandbox"|"produccion", apiKey?, codigoSucursalSII? }
 *
 * La key se cifra y se guarda en `organizaciones/{orgId}/integraciones/{proveedor}`
 * con Admin SDK. La respuesta jamás la incluye.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimitAsync, API_RATE_LIMIT } from "@/lib/security/rateLimit";
import { rateLimitedResponse, badRequestResponse } from "@/lib/security/apiAuth";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import {
  guardarIntegracionDTE,
  leerEstadoPublicoIntegracion,
} from "@/lib/services/sii/proveedores/credenciales";
import { respuestaDeErrorDte } from "@/lib/services/sii/errorHttp";

export const runtime = "nodejs";

const ROLES_CONFIG = ["SUPER_ADMIN", "ADMIN"] as const;

const putSchema = z.object({
  proveedor: z.literal("openfactura"),
  ambiente: z.enum(["sandbox", "produccion"]),
  apiKey: z.string().max(200).optional(),
  codigoSucursalSII: z.string().max(20).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await verificarSesionStaff(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const estado = await leerEstadoPublicoIntegracion(auth.sesion.organizationId);
    return NextResponse.json(estado, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return respuestaDeErrorDte(err, "api/integraciones/proveedor-dte GET");
  }
}

export async function PUT(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_CONFIG);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const forbidden = denyIfReadOnly(sesion.role);
  if (forbidden) return forbidden;

  const rl = await checkRateLimitAsync(`dte-config:${sesion.organizationId}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  const p = putSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return badRequestResponse("Datos inválidos: indica proveedor y ambiente.");

  try {
    const estado = await guardarIntegracionDTE(sesion.organizationId, sesion.uid, p.data);
    return NextResponse.json(estado, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return respuestaDeErrorDte(err, "api/integraciones/proveedor-dte PUT");
  }
}
