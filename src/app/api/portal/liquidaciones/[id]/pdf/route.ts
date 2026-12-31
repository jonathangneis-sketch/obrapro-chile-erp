/**
 * GET /api/portal/liquidaciones/[id]/pdf
 *
 * Sirve el PDF de la liquidación al trabajador autenticado, haciendo streaming
 * desde Storage en vez de redirigir a una URL firmada.
 *
 * Una URL firmada es un permiso portable: quien la reciba —un reenvío de
 * correo, el historial del navegador en un equipo compartido de la obra, el log
 * de un proxy— abre el documento sin sesión y sin dejar rastro. Sirviendo por
 * aquí, cada descarga vuelve a comprobar quién la pide y que el documento sea
 * suyo.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { limitar } from "@/lib/security/limiteUsuario";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { liquidacionEmisionService } from "@/lib/services/liquidacionEmisionService";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionPortal(request);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;
  const tope = await limitar(`portal-pdf:${sesion.uid}`, 30);
  if (tope) return tope;

  try {
    const liq = await liquidacionAdminRepository.getLiquidacion(
      id,
      sesion.organizationId,
    );

    // Mismo 404 para "no existe", "es de otra empresa" y "es de otro
    // trabajador": distinguirlos convertiría esta ruta en un oráculo para
    // averiguar qué liquidaciones existen.
    if (
      !liq ||
      liq.trabajadorId !== sesion.trabajadorId ||
      liq.estado === "borrador"
    ) {
      return NextResponse.json(
        { error: "Documento no encontrado." },
        { status: 404 },
      );
    }

    const resultado = await liquidacionEmisionService.obtenerPdf(
      id,
      sesion.organizationId,
      resolverAppOrigin(request),
    );
    if (!resultado) {
      return NextResponse.json(
        { error: "Documento no encontrado." },
        { status: 404 },
      );
    }

    const nombre = `Liquidacion_${String(resultado.periodo)}_${String(resultado.rut)}.pdf`.replace(/[^A-Za-z0-9._-]/g, "");
    return new NextResponse(new Uint8Array(resultado.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombre}"`,
        // Sin caché compartida: es un documento personal.
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/portal/liquidaciones/pdf] Error:", error);
    return NextResponse.json(
      { error: "No se pudo abrir el documento." },
      { status: 500 },
    );
  }
}
