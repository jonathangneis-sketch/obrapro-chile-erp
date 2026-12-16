/**
 * POST /api/rrhh/liquidaciones/[id]/costo
 *
 * Registra, EN EL SERVIDOR, el costo de obra y las cuentas por pagar (sueldo y
 * Previred) de una liquidación guardada. Reemplaza a los suscriptores que corrían
 * en el navegador y que fallaban en silencio cuando liquidaba RR.HH. (las reglas
 * de `cost_ledger` y `finanzas_facturacion` no los dejan escribir).
 *
 * Seguridad: sesión de staff con rol de nómina, plan con el módulo RR.HH. y la
 * organización sale del token (nunca del body). Los montos salen de la
 * liquidación guardada, no de lo que mande el cliente. Es idempotente: se puede
 * repetir sin duplicar nada.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { imputarCostoLaboralLiquidacion } from "@/lib/services/costoLaboralLiquidacionService";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

/** Un cierre de nómina masivo llama una vez por trabajador. */
const LIMITE_COSTO = { maxRequests: 300, windowMs: 60_000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Falta el id de la liquidación." }, { status: 400 });
  }

  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  const limite = await checkRateLimit(`costo-liq:${sesion.uid}`, LIMITE_COSTO);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes seguidas. Espera un momento e inténtalo de nuevo." },
      { status: 429 },
    );
  }

  try {
    const resultado = await imputarCostoLaboralLiquidacion({
      organizationId: sesion.organizationId,
      liquidacionId: id,
      actorUid: sesion.uid,
    });
    if (!resultado.ok) {
      return NextResponse.json(
        { error: resultado.error },
        { status: resultado.motivo === "no_encontrada" ? 404 : 422 },
      );
    }
    return NextResponse.json(resultado);
  } catch (error) {
    console.error("[api/rrhh/liquidaciones/costo] Error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el costo de la liquidación. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
