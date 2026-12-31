/** POST /api/prevencion/registros/[id]/anular  { motivo }: solo mientras está abierto; no borra nada. */
import { NextResponse } from "next/server";
import { anularSesion } from "@/lib/services/prevencion/firmaSesionService";
import { conActor, leerJson } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/registros/anular", async (actor) => {
    await anularSesion((await params).id, ((await leerJson(req)) as { motivo?: unknown } | null)?.motivo, actor);
    return NextResponse.json({ ok: true });
  });
}
