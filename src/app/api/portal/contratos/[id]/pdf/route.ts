/**
 * GET /api/portal/contratos/[id]/pdf
 *
 * Entrega el contrato al trabajador autenticado haciendo streaming desde
 * Storage (no una URL firmada: cada descarga vuelve a comprobar la sesión).
 * Mismo criterio que `/api/portal/liquidaciones/[id]/pdf`.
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
    const contrato = await documentosLaboralesAdminRepository.getContrato(id, sesion.organizationId);

    // Mismo 404 para «no existe», «es de otra empresa», «es de otro trabajador»
    // y «es un borrador»: distinguirlos permitiría averiguar qué contratos existen.
    if (!contrato || contrato.trabajadorId !== sesion.trabajadorId || contrato.estadoContrato === "borrador") {
      return json({ error: "Documento no encontrado." }, 404);
    }

    const ruta = rutaArchivoDeDocumento(contrato, sesion.organizationId);
    if (!ruta) return json({ error: "Este contrato aún no tiene copia digital. Pídela a Recursos Humanos." }, 409);

    return respuestaArchivo(await leerArchivo(ruta), "Contrato_de_trabajo");
  } catch (error) {
    console.error("[api/portal/contratos/pdf] Error:", error);
    return json({ error: "No se pudo abrir el documento." }, 500);
  }
}
