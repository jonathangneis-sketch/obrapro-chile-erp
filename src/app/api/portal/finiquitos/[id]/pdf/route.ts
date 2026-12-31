/**
 * GET /api/portal/finiquitos/[id]/pdf
 *
 * Entrega el finiquito al trabajador autenticado haciendo streaming desde
 * Storage (no una URL firmada). Mismo criterio que
 * `/api/portal/liquidaciones/[id]/pdf`.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { limitar } from "@/lib/security/limiteUsuario";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { leerArchivo, respuestaArchivo, rutaArchivoDeDocumento } from "@/lib/portal/documentos/archivos";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;
  const tope = await limitar(`portal-pdf:${sesion.uid}`, 30);
  if (tope) return tope;

  try {
    const finiquito = await documentosLaboralesAdminRepository.getFiniquito(id, sesion.organizationId);

    // Mismo 404 para «no existe», «es de otra empresa» y «es de otro trabajador».
    if (!finiquito || finiquito.trabajadorId !== sesion.trabajadorId) {
      return json({ error: "Documento no encontrado." }, 404);
    }

    const ruta = rutaArchivoDeDocumento(finiquito, sesion.organizationId);
    if (!ruta) return json({ error: "Este finiquito aún no tiene copia digital. Pídela a Recursos Humanos." }, 409);

    return respuestaArchivo(await leerArchivo(ruta), "Finiquito");
  } catch (error) {
    console.error("[api/portal/finiquitos/pdf] Error:", error);
    return json({ error: "No se pudo abrir el documento." }, 500);
  }
}
