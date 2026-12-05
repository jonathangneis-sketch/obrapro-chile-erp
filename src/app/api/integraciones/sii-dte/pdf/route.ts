/**
 * GET /api/integraciones/sii-dte/pdf?documento=factura|nota&id=...
 * Entrega el PDF del DTE (guardado al emitir, o pedido al proveedor). Requiere
 * el token Bearer del usuario, así que el cliente lo abre con fetch + blob, no
 * con un <a href> directo.
 */
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitAsync, API_RATE_LIMIT } from "@/lib/security/rateLimit";
import { rateLimitedResponse } from "@/lib/security/apiAuth";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { obtenerPdfDTEReal } from "@/lib/services/sii/dteProvider";
import { respuestaDeErrorDte } from "@/lib/services/sii/errorHttp";

export const runtime = "nodejs";
export const maxDuration = 30;

const ROLES_FINANZAS = ["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"] as const;

export async function GET(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_FINANZAS);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const rl = await checkRateLimitAsync(`dte-pdf:${sesion.organizationId}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  const documento = req.nextUrl.searchParams.get("documento");
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if ((documento !== "factura" && documento !== "nota") || !id || id.length > 128) {
    return NextResponse.json({ error: "Indica documento (factura | nota) e id." }, { status: 400 });
  }

  try {
    const { base64 } = await obtenerPdfDTEReal({ organizationId: sesion.organizationId, documento, id });
    const bytes = Buffer.from(base64, "base64");
    // No se sirve nada que no sea un PDF de verdad.
    if (bytes.subarray(0, 4).toString("latin1") !== "%PDF") {
      return NextResponse.json({ error: "El proveedor no entregó un PDF válido." }, { status: 502 });
    }
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="dte-${String(documento).replace(/[^A-Za-z0-9_-]/g, "")}-${String(id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20)}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return respuestaDeErrorDte(err, "api/integraciones/sii-dte/pdf");
  }
}
