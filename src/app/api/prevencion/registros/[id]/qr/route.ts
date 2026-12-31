/** POST /api/prevencion/registros/[id]/qr  { horas }: QR nuevo; el anterior deja de servir. */
import { NextResponse } from "next/server";
import { ErrorFirma, HORAS_VIGENCIA } from "@/lib/domain/prevencion/firma/reglas";
import { renovarQr } from "@/lib/services/prevencion/firmaSesionService";
import { conActor, leerJson } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/registros/qr", async (actor) => {
    const horas = Number(((await leerJson(req)) as { horas?: unknown } | null)?.horas);
    if (!HORAS_VIGENCIA.includes(horas)) throw new ErrorFirma("Elige cuánto dura el QR.");
    await renovarQr((await params).id, horas, actor);
    return NextResponse.json({ ok: true });
  });
}
