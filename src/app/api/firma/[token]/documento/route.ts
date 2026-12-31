/** GET /api/firma/[token]/documento: el PDF que la persona lee antes de firmar, mientras el QR sirve. */
import { ErrorFirma } from "@/lib/domain/prevencion/firma/reglas";
import { leerArchivo } from "@/lib/services/prevencion/archivosFirma";
import { leerSesionPorToken } from "@/lib/services/prevencion/firmaSesionService";
import { conTopePublico, responderPdf } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return conTopePublico(req, "firma-documento", 60, async () => {
    const s = await leerSesionPorToken((await params).token);
    const bytes = s.documento ? await leerArchivo(s.id, "documento", s.documento.partes) : null;
    if (!bytes || !s.documento) throw new ErrorFirma("Este registro no tiene un documento adjunto.", 404);
    return responderPdf(bytes, s.documento.nombre);
  });
}
