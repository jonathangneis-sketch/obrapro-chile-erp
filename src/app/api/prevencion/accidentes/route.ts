/**
 * GET  /api/prevencion/accidentes?proyectoId=…  accidentes de la obra. Quien no opera
 *      prevención recibe solo lo que cuentan los indicadores, sin relato ni historial.
 * POST /api/prevencion/accidentes               { proyectoId, clave, …datos }
 */
import { NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { ErrorFirma } from "@/lib/domain/prevencion/firma/reglas";
import { ROLES_PREVENCION } from "@/lib/domain/prevencion/firma/permisos";
import { listarAccidentes, registrarAccidente } from "@/lib/services/prevencion/accidentesService";
import { conActor, leerJson, responder } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const auth = await verificarSesionStaff(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  return responder("api/prevencion/accidentes", async () => {
    const proyectoId = new URL(req.url).searchParams.get("proyectoId")?.trim();
    if (!proyectoId) throw new ErrorFirma("Falta la obra.", 400);
    const lista = await listarAccidentes(proyectoId, auth.sesion.organizationId);
    const completo = ROLES_PREVENCION.some((r) => r === auth.sesion.rolAplicacion);
    return NextResponse.json({
      completo,
      accidentes: completo ? lista : lista.map((a) => ({
        id: a.id, fecha: a.fecha, tipo: a.tipo, trayecto: a.trayecto, diasPerdidos: a.diasPerdidos, resuelto: a.resuelto,
        descripcion: "", area: "", conocidoEn: null, denuncia: null, avisoAutoridad: null,
        anulado: a.anulado ? { en: a.anulado.en, motivo: "" } : null, historial: [],
      })),
    });
  });
}

export function POST(req: Request) {
  return conActor(req, "api/prevencion/accidentes", async (actor) => {
    const cuerpo = await leerJson(req);
    const proyectoId = (cuerpo as { proyectoId?: unknown } | null)?.proyectoId;
    if (typeof proyectoId !== "string") throw new ErrorFirma("Falta la obra.", 400);
    return NextResponse.json({ accidente: await registrarAccidente(proyectoId, cuerpo, actor) }, { status: 201 });
  });
}
