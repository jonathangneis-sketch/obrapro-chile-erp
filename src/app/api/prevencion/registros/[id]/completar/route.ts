/**
 * POST /api/prevencion/registros/[id]/completar  { reintentar?, desde? }
 * Descuenta Bodega y envía una tanda de copias. El panel la repite hasta `porEnviar: 0`.
 */
import { NextResponse } from "next/server";
import { completarCierre } from "@/lib/services/prevencion/firmaCierreService";
import { conActor, leerJson } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";
export const maxDuration = 60;

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/registros/completar", async (actor) => {
    const b = (await leerJson(req)) as { reintentar?: unknown; desde?: unknown } | null;
    const reintento = b?.reintentar === true ? { desde: typeof b.desde === "string" ? b.desde : null } : null;
    return NextResponse.json(await completarCierre((await params).id, reintento, actor));
  });
}
