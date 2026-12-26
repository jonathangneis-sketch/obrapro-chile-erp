/**
 * POST /api/rrhh/cartas-aviso
 *
 * Guarda una nueva Carta de Aviso de Término (Art. 162 CT) en Firestore.
 * Colección: `cartas_aviso_162`.
 *
 * Requiere rol RRHH / ADMIN / SUPER_ADMIN.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { CAUSAL_FINIQUITO_LABELS, type CausalFiniquito } from "@/lib/domain/hr/finiquitoCalculos";

export const runtime = "nodejs";

interface CartaAvisoPayload {
  organizationId?: string;
  trabajadorId: string;
  causal: CausalFiniquito;
  hechos: string;
  fechaTermino: string;
  pagaIndemnizacionSustitutiva?: boolean;
  montoSustitutiva?: number;
  cotizacionesPagadas?: boolean;
  folioInspeccion?: string;
  firmado?: boolean;
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { sesion } = auth;

  const limite = await checkRateLimit(`crear-carta-aviso:${auth.sesion.uid}`, { maxRequests: 20, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas cartas creadas seguidas. Espera un momento." }, { status: 429 });
  }

  let body: CartaAvisoPayload;
  try {
    body = (await request.json()) as CartaAvisoPayload;
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  if (
    !body.trabajadorId ||
    !body.causal ||
    !body.hechos ||
    !body.fechaTermino
  ) {
    return NextResponse.json(
      { error: "Faltan campos obligatorios." },
      { status: 400 },
    );
  }

  // `hechos` debe ser texto: un número u objeto hacía fallar `.trim()` con un 500 genérico.
  if (typeof body.hechos !== "string" || body.hechos.trim() === "") {
    return NextResponse.json({ error: "Los hechos deben ser un texto." }, { status: 400 });
  }

  // La causal debe existir en el dominio (la misma lista de los finiquitos).
  if (typeof body.causal !== "string" || !Object.hasOwn(CAUSAL_FINIQUITO_LABELS, body.causal)) {
    return NextResponse.json({ error: "Causal de término no válida." }, { status: 400 });
  }

  try {
    // Verificar que el trabajador pertenezca a la organización
    const trabajadorSnap = await adminDb()
      .collection("trabajadores")
      .doc(body.trabajadorId)
      .get();

    if (
      !trabajadorSnap.exists ||
      trabajadorSnap.data()?.organizationId !== sesion.organizationId
    ) {
      return NextResponse.json(
        { error: "Trabajador no encontrado." },
        { status: 404 },
      );
    }

    const docRef = adminDb().collection("cartas_aviso_162").doc();
    const doc = {
      organizationId: sesion.organizationId,
      trabajadorId: body.trabajadorId,
      causal: body.causal,
      hechos: body.hechos.trim(),
      fechaTermino: body.fechaTermino,
      ...(body.pagaIndemnizacionSustitutiva !== undefined && {
        pagaIndemnizacionSustitutiva: body.pagaIndemnizacionSustitutiva,
      }),
      ...(body.montoSustitutiva !== undefined && {
        montoSustitutiva: Number(body.montoSustitutiva),
      }),
      cotizacionesPagadas: body.cotizacionesPagadas ?? true,
      ...(body.folioInspeccion && {
        folioInspeccion: body.folioInspeccion.trim(),
      }),
      // La firma la registra el flujo de firma; nunca se acepta del cliente.
      firmado: false,
      creadoEn: FieldValue.serverTimestamp(),
      creadoPor: sesion.uid,
    };

    await docRef.set(doc);
    return NextResponse.json({ id: docRef.id }, { status: 201 });
  } catch (error) {
    console.error("[api/rrhh/cartas-aviso POST] Error:", error);
    return NextResponse.json(
      { error: "Error al guardar la carta de aviso." },
      { status: 500 },
    );
  }
}
