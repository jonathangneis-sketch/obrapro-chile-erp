/**
 * GET /api/verificar-registro/[id]?c=CODIGO: verificación pública de un registro sellado.
 * Con el código impreso muestra RUT enmascarados y horas, nunca nombres ni firmas.
 */
import { NextResponse } from "next/server";
import { verificarRegistro } from "@/lib/services/prevencion/firmaCierreService";
import { conTopePublico } from "@/lib/services/prevencion/rutaFirma";

export const runtime = "nodejs";

export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return conTopePublico(req, "verificar-registro", 20, async () => {
    const codigo = new URL(req.url).searchParams.get("c") ?? "";
    const r = await verificarRegistro((await params).id, codigo);
    return NextResponse.json(r, { status: r.encontrado ? 200 : 404, headers: { "Cache-Control": "no-store" } });
  });
}
