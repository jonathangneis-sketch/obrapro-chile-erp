/** GET /api/prevencion/registros/[id]/pdf: el PDF sellado, tal como quedó al cerrar. */
import { leerPdfSellado } from "@/lib/services/prevencion/firmaCierreService";
import { conActor, responderPdf } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/registros/pdf", async (actor) => {
    const { bytes, sesion } = await leerPdfSellado((await params).id, actor.organizationId);
    return responderPdf(bytes, `registro-${sesion.tipo}-${sesion.fecha}.pdf`);
  });
}
