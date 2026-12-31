/**
 * GET  /api/prevencion/registros?proyectoId=…  lista los registros con firma de la obra.
 * POST /api/prevencion/registros               crea uno (formulario: `datos` JSON + `documento` PDF opcional).
 */
import { NextResponse } from "next/server";
import { ErrorFirma, MAX_DOCUMENTO_BYTES } from "@/lib/domain/prevencion/firma/reglas";
import { crearSesion, listarSesiones } from "@/lib/services/prevencion/firmaSesionService";
import { conActor } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function GET(req: Request) {
  return conActor(req, "api/prevencion/registros", async (actor) => {
    const proyectoId = new URL(req.url).searchParams.get("proyectoId")?.trim();
    if (!proyectoId) throw new ErrorFirma("Falta la obra.", 400);
    return NextResponse.json({ registros: await listarSesiones(proyectoId, actor.organizationId) });
  });
}

export function POST(req: Request) {
  return conActor(req, "api/prevencion/registros", async (actor) => {
    let datos: unknown;
    let archivo: { nombre: string; bytes: Buffer } | null = null;
    try {
      const form = await req.formData();
      datos = JSON.parse(String(form.get("datos") ?? ""));
      const doc = form.get("documento");
      if (doc instanceof File && doc.size > 0) {
        if (doc.size > MAX_DOCUMENTO_BYTES) throw new ErrorFirma("El PDF pesa más de 4 MB. Redúcelo y súbelo de nuevo.", 413);
        archivo = { nombre: doc.name, bytes: Buffer.from(await doc.arrayBuffer()) };
      }
    } catch (err) {
      if (err instanceof ErrorFirma) throw err;
      throw new ErrorFirma("Solicitud no válida.", 400);
    }
    const sesion = await crearSesion(datos, archivo, actor);
    return NextResponse.json({ id: sesion.id }, { status: 201 });
  });
}
