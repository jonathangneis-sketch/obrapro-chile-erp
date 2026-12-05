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
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { obtenerIndicadoresLaborales } from "@/lib/services/dtChileService";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  try {
    const indicadores = await obtenerIndicadoresLaborales();
    return NextResponse.json({ ok: true, indicadores }, {
      headers: {
        // Solo caché del navegador de quien pidió (private). Con «public,
        // s-maxage» la CDN podía entregar la respuesta guardada a cualquiera sin
        // pasar por verificarSesionStaff. mindicador.cl ya se cachea 1 h en el
        // servidor (fetch con revalidate), así que no se pierde rendimiento.
        "Cache-Control": "private, max-age=1800",
        Vary: "Authorization, Cookie",
      },
    });
  } catch (error) {
    console.error("[api/rrhh/indicadores] Error:", error);
    return NextResponse.json({ error: "No se pudieron obtener los indicadores." }, { status: 500 });
  }
}
