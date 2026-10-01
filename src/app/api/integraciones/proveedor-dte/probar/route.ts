/**
 * POST /api/integraciones/proveedor-dte/probar — "Probar conexión".
 * Body: { proveedor, ambiente, apiKey? }. Si no viene `apiKey`, se prueba la
 * guardada (leída en el servidor). Hace una consulta de solo lectura al
 * proveedor; no emite nada. La respuesta jamás incluye la key.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimitAsync } from "@/lib/security/rateLimit";
import { rateLimitedResponse, badRequestResponse } from "@/lib/security/apiAuth";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { leerIntegracionDTE } from "@/lib/services/sii/proveedores/credenciales";
import { crearProveedorDTE } from "@/lib/services/sii/proveedores";
import { respuestaDeErrorDte } from "@/lib/services/sii/errorHttp";

export const runtime = "nodejs";
export const maxDuration = 30;

const ROLES_CONFIG = ["SUPER_ADMIN", "ADMIN"] as const;

const schema = z.object({
  proveedor: z.literal("openfactura"),
  ambiente: z.enum(["sandbox", "produccion"]),
  apiKey: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_CONFIG);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const forbidden = denyIfReadOnly(sesion.role);
  if (forbidden) return forbidden;

  // Estricto: cada prueba pega contra el proveedor con la key del usuario.
  const rl = await checkRateLimitAsync(`dte-probar:${sesion.organizationId}`, { windowMs: 60_000, max: 10 });
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return badRequestResponse("Datos inválidos: indica proveedor y ambiente.");

  try {
    let apiKey = p.data.apiKey?.trim() ?? "";
    if (!apiKey) {
      const guardada = await leerIntegracionDTE(sesion.organizationId);
      if (!guardada) {
        return NextResponse.json(
          { ok: false, mensaje: "Ingresa la API key para probar la conexión." },
          { status: 400 },
        );
      }
      apiKey = guardada.apiKey;
    }
    const proveedor = crearProveedorDTE({ proveedor: p.data.proveedor, ambiente: p.data.ambiente, apiKey });
    const r = await proveedor.probarConexion();
    return NextResponse.json({ ok: r.ok, mensaje: r.mensaje }, { status: r.ok ? 200 : 400 });
  } catch (err) {
    return respuestaDeErrorDte(err, "api/integraciones/proveedor-dte/probar");
  }
}
