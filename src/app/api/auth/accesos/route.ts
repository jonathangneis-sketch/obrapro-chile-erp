/**
 * GET /api/auth/accesos
 *
 * Últimos accesos AL PANEL del usuario autenticado (Parte C, punto 8). Alimenta
 * la sección "Seguridad" de Mi Cuenta.
 *
 * Solo devuelve los accesos del propio uid, que sale del token verificado —no
 * de la URL— así que nadie puede pedir el historial de otro. Además respeta el
 * correo verificado y la revocación, porque usa el helper central de sesión.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { listarAccesosPanel } from "@/lib/services/accesoPanelService";
import { handleApiError } from "@/lib/infrastructure/apiError";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const ses = await verificarSesionStaff(request);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }

  try {
    const accesos = await listarAccesosPanel(ses.sesion.uid, 20);
    return NextResponse.json({
      accesos: accesos.map((a) => ({
        fecha: a.fecha,
        ip: a.ip,
        userAgent: a.userAgent,
        proveedor: a.proveedor,
        dispositivoConocido: a.dispositivoConocido,
      })),
    });
  } catch (error) {
    return handleApiError("auth/accesos", error, request);
  }
}
