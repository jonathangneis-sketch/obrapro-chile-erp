/** POST /api/firma/[token]/identificar  { rut }: dice si ESA persona está en la lista y si ya firmó. */
import { NextResponse } from "next/server";
import { identificar } from "@/lib/services/prevencion/firmaSesionService";
import { conTopePublico, leerJson } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return conTopePublico(req, "firma-identificar", 60, async () => {
    const rut = ((await leerJson(req)) as { rut?: unknown } | null)?.rut;
    return NextResponse.json(await identificar((await params).token, rut));
  });
}
