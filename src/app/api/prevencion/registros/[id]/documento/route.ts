/** GET /api/prevencion/registros/[id]/documento: el PDF adjunto, también después de cerrar. */
import { leerDocumentoAdjunto } from "@/lib/services/prevencion/firmaCierreService";
import { conActor, responderPdf } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/registros/documento", async (actor) => {
    const { bytes, nombre } = await leerDocumentoAdjunto((await params).id, actor.organizationId);
    return responderPdf(bytes, nombre);
  });
}
