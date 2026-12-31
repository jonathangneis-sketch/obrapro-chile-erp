/** POST /api/prevencion/accidentes/[id]  { accion: corregir | resolver | denunciar | avisar | anular, … }. No existe borrar. */
import { NextResponse } from "next/server";
import { modificarAccidente } from "@/lib/services/prevencion/accidentesService";
import { conActor, leerJson } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/accidentes/id", async (actor) =>
    NextResponse.json({ accidente: await modificarAccidente((await params).id, await leerJson(req), actor) }));
}
