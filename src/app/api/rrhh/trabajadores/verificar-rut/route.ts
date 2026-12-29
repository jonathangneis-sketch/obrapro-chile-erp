/**
 * POST /api/rrhh/trabajadores/verificar-rut  { rut }
 *
 * Antes de crear un trabajador: ¿ese RUT ya está en la organización?
 * Responde `libre`, `vigente` o `desvinculado` (puede ser una recontratación).
 * La organización sale del token, nunca de la petición.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { normalizarRut, rutDeFicha } from "@/lib/rut";

export const runtime = "nodejs";

const DESVINCULADO = ["inactivo", "finiquitado"];

export async function POST(request: NextRequest) {
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const acceso = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
    if (!acceso.ok) return NextResponse.json({ error: acceso.error }, { status: acceso.status });

    const limite = await checkRateLimit(`verificar-rut:${sesion.uid}`, { maxRequests: 60, windowMs: 60_000 });
    if (!limite.allowed) {
      return NextResponse.json({ error: "Demasiadas solicitudes. Espera un momento." }, { status: 429 });
    }

    const body = (await request.json().catch(() => null)) as { rut?: unknown } | null;
    const rut = normalizarRut(body?.rut);
    if (!rut) return NextResponse.json({ error: "El RUT no es válido." }, { status: 400 });

    // Se compara normalizado: en la base conviven RUT con y sin puntos.
    const snap = await adminDb()
      .collection("trabajadores")
      .where("organizationId", "==", sesion.organizationId)
      .select("rut", "estado", "nombres", "apellidos")
      .get();

    const iguales = snap.docs
      .filter((d) => normalizarRut(rutDeFicha(d.data().rut, d.id)) === rut)
      .map((d) => d.data());
    const vigente = iguales.find((d) => !DESVINCULADO.includes(String(d.estado)));
    const ficha = vigente ?? iguales[0];
    if (!ficha) return NextResponse.json({ estado: "libre" });

    return NextResponse.json({
      estado: vigente ? "vigente" : "desvinculado",
      nombre: `${ficha.nombres ?? ""} ${ficha.apellidos ?? ""}`.trim(),
    });
  } catch (error) {
    console.error("[api/rrhh/trabajadores/verificar-rut] Error:", error instanceof Error ? error.name : "desconocido");
    return NextResponse.json({ error: "No se pudo comprobar el RUT. Inténtalo de nuevo." }, { status: 500 });
  }
}
