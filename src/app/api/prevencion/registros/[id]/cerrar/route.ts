/** POST /api/prevencion/registros/[id]/cerrar  { confirmaPresencia, motivoFaltantes? }: sella el registro. */
import { NextResponse } from "next/server";
import { cerrarSesion } from "@/lib/services/prevencion/firmaCierreService";
import { conActor, leerJson } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";
export const maxDuration = 60;

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/registros/cerrar", async (actor) => {
    const cierre = await cerrarSesion((await params).id, await leerJson(req), actor);
    return NextResponse.json({ totalFirmas: cierre.totalFirmas, faltantes: cierre.faltantes.length });
  });
}
