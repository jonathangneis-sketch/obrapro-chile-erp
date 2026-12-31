/** POST /api/prevencion/registros/[id]/negativa  { rut, nombre?, motivo, testigo }: alguien no quiso firmar. */
import { NextResponse } from "next/server";
import { registrarNegativaEnTerreno } from "@/lib/services/prevencion/firmaSesionService";
import { conActor, leerJson } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/registros/negativa", async (actor) => {
    await registrarNegativaEnTerreno((await params).id, await leerJson(req), actor);
    return NextResponse.json({ ok: true }, { status: 201 });
  });
}
