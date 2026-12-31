/** GET /api/prevencion/registros/[id]: detalle para el panel. No entrega los trazos: están en el PDF. */
import { NextResponse } from "next/server";
import { calcularFaltantes } from "@/lib/domain/prevencion/firma/reglas";
import { leerRegistros, leerSesion } from "@/lib/services/prevencion/firmaSesionService";
import { conActor } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conActor(req, "api/prevencion/registros/[id]", async (actor) => {
    const { id } = await params;
    const sesion = await leerSesion(id, actor.organizationId);
    const registros = await leerRegistros(id);
    return NextResponse.json({
      // El token solo sirve mientras está abierta: después no hay para qué mostrarlo.
      sesion: { ...sesion, token: sesion.estado === "abierta" ? sesion.token : "" },
      // Lista blanca: el trazo, la IP, el teléfono y el correo no salen al navegador.
      registros: registros.map((r) => ({
        id: r.id, clase: r.clase, rut: r.rut, nombre: r.nombre, empresa: r.empresa, trabajadorId: r.trabajadorId,
        fueraDeCuadrilla: r.fueraDeCuadrilla, en: r.en, consentimiento: r.consentimiento, motivo: r.motivo,
        testigo: r.testigo, registradaPor: r.registradaPor, copia: r.copia,
      })),
      faltantes: sesion.cierre?.faltantes ?? calcularFaltantes(sesion.esperados, registros),
    });
  });
}
