/**
 * GET /api/rrhh/dotacion[?proyectoId=…]
 *
 * Lista los trabajadores ACTIVOS de la organización del token (o de una obra).
 *
 * - Roles de nómina (SUPER_ADMIN, ADMIN, RRHH, CONTADOR): ficha completa, la
 *   misma que antes leían directo de Firestore.
 * - GERENTE_PROYECTO y JEFE_TERRENO: solo id, RUT, nombre, cargo, obra y estado
 *   (`proyectarDotacion`, lista blanca). Nunca sueldo, AFP, previsión ni datos
 *   bancarios.
 *
 * Existe porque Firestore no puede ocultar campos de un documento: para cerrar
 * la ficha a los roles de obra, lo que ellos necesitan (directorio, conteo de
 * personal) tiene que pasar por el servidor. La organización sale del token.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import {
  ROLES_DOTACION,
  esRolDeNomina,
  proyectarDotacion,
} from "@/lib/domain/hr/dotacionPublica";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

const LIMITE = { maxRequests: 120, windowMs: 60_000 };

export async function GET(request: NextRequest) {
  const auth = await verificarSesionStaff(request, ROLES_DOTACION);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { sesion } = auth;

  const limite = await checkRateLimit(`dotacion:${sesion.uid}`, LIMITE);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas solicitudes. Espera un momento." }, { status: 429 });
  }

  const proyectoId = request.nextUrl.searchParams.get("proyectoId")?.trim() || null;

  try {
    const completa = esRolDeNomina(sesion.rolAplicacion);
    // Con licencia, suspendidos o de baja: solo para nómina (libro de asistencia).
    const todos = completa && request.nextUrl.searchParams.get("todos") === "1";
    let consulta = adminDb()
      .collection("trabajadores")
      .where("organizationId", "==", sesion.organizationId);
    if (!todos) consulta = consulta.where("estado", "==", "activo");
    if (proyectoId) consulta = consulta.where("proyectoId", "==", proyectoId);

    const snap = await consulta.get();

    const trabajadores = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return completa ? { id: d.id, ...data } : proyectarDotacion(d.id, data);
    });

    return NextResponse.json({ trabajadores, total: trabajadores.length, fichaCompleta: completa });
  } catch (error) {
    console.error("[api/rrhh/dotacion] Error:", error);
    return NextResponse.json({ error: "No se pudo leer la dotación." }, { status: 500 });
  }
}
