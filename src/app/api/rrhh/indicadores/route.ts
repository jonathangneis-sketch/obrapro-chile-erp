/**
 * GET /api/rrhh/indicadores
 *
 * Devuelve los indicadores laborales actuales de Chile:
 * UF, UTM y tope imponible AFP (90 UF). El IMM viene siempre null: la fuente
 * (mindicador.cl) no lo publica.
 * 
 * Fuente: mindicador.cl (datos CMF/Banco Central — públicos, sin auth).
 * Se cachea 1 hora en el servidor y 30 min en el navegador.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { obtenerIndicadoresLaborales } from "@/lib/services/dtChileService";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const indicadores = await obtenerIndicadoresLaborales();
    return NextResponse.json({ ok: true, indicadores }, {
      headers: {
        // Cache en CDN 1h, revalidar cada 30m en el cliente
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=1800",
      },
    });
  } catch (error) {
    console.error("[api/rrhh/indicadores] Error:", error);
    return NextResponse.json({ error: "No se pudieron obtener los indicadores." }, { status: 500 });
  }
}
