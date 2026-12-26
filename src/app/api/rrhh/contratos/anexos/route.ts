/**
 * POST /api/rrhh/contratos/anexos
 *
 * Crea un documento de Anexo de Contrato en la colección `contratos_anexos`.
 * No genera el PDF — eso lo hace POST /api/rrhh/contratos/anexos/{id}.
 *
 * Requiere rol RRHH / ADMIN / SUPER_ADMIN.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { TipoAnexo } from "@/lib/services/pdf/generators/AnexoContratoPdfDocument";

export const runtime = "nodejs";

interface AnexoPayload {
  trabajadorId: string;
  contratoId: string;
  tipo: TipoAnexo;
  fechaModificacion: string;
  cargoAnterior?: string;
  cargoNuevo?: string;
  funcionesNuevas?: string;
  sueldoBaseAnterior?: number;
  sueldoBaseNuevo?: number;
  bonoColacionNuevo?: number;
  bonoMovilizacionNuevo?: number;
  jornadaNueva?: string;
  horasSemanalesNuevo?: number;
  horarioNuevo?: string;
  lugarNuevo?: string;
  fechaTerminoNuevo?: string;
  clausulaLibre?: string;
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

  const limite = await checkRateLimit(`crear-anexo:${auth.sesion.uid}`, { maxRequests: 20, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiados anexos creados seguidos. Espera un momento." }, { status: 429 });
  }

  let body: AnexoPayload;
  try {
    body = (await request.json()) as AnexoPayload;
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  if (
    !body.trabajadorId ||
    !body.contratoId ||
    !body.tipo ||
    !body.fechaModificacion
  ) {
    return NextResponse.json(
      { error: "Faltan campos obligatorios." },
      { status: 400 },
    );
  }

  try {
    // Verificar que el contrato pertenece al tenant
    const contratoSnap = await adminDb()
      .collection("contratos_trabajo")
      .doc(body.contratoId)
      .get();

    if (
      !contratoSnap.exists ||
      contratoSnap.data()?.organizationId !== sesion.organizationId
    ) {
      return NextResponse.json(
        { error: "Contrato no encontrado." },
        { status: 404 },
      );
    }

    // El anexo debe corresponder al trabajador del contrato: sin esto se podía
    // asociar un anexo a otro trabajador de la misma empresa.
    const trabajadorDelContrato = contratoSnap.data()?.trabajadorId;
    if (
      typeof trabajadorDelContrato === "string" &&
      trabajadorDelContrato !== body.trabajadorId
    ) {
      return NextResponse.json(
        { error: "El anexo no corresponde al trabajador de este contrato." },
        { status: 400 },
      );
    }

    const docRef = adminDb().collection("contratos_anexos").doc();
    const doc = {
      organizationId: sesion.organizationId,
      trabajadorId: body.trabajadorId,
      contratoId: body.contratoId,
      tipo: body.tipo,
      fechaModificacion: body.fechaModificacion,
      ...(body.cargoAnterior !== undefined && {
        cargoAnterior: body.cargoAnterior,
      }),
      ...(body.cargoNuevo !== undefined && { cargoNuevo: body.cargoNuevo }),
      ...(body.funcionesNuevas !== undefined && {
        funcionesNuevas: body.funcionesNuevas,
      }),
      ...(body.sueldoBaseAnterior !== undefined && {
        sueldoBaseAnterior: body.sueldoBaseAnterior,
      }),
      ...(body.sueldoBaseNuevo !== undefined && {
        sueldoBaseNuevo: body.sueldoBaseNuevo,
      }),
      ...(body.bonoColacionNuevo !== undefined && {
        bonoColacionNuevo: body.bonoColacionNuevo,
      }),
      ...(body.bonoMovilizacionNuevo !== undefined && {
        bonoMovilizacionNuevo: body.bonoMovilizacionNuevo,
      }),
      ...(body.jornadaNueva !== undefined && {
        jornadaNueva: body.jornadaNueva,
      }),
      ...(body.horasSemanalesNuevo !== undefined && {
        horasSemanalesNuevo: body.horasSemanalesNuevo,
      }),
      ...(body.horarioNuevo !== undefined && {
        horarioNuevo: body.horarioNuevo,
      }),
      ...(body.lugarNuevo !== undefined && { lugarNuevo: body.lugarNuevo }),
      ...(body.fechaTerminoNuevo !== undefined && {
        fechaTerminoNuevo: body.fechaTerminoNuevo,
      }),
      ...(body.clausulaLibre !== undefined && {
        clausulaLibre: body.clausulaLibre,
      }),
      firmado: false,
      creadoEn: FieldValue.serverTimestamp(),
      creadoPor: sesion.uid,
    };

    await docRef.set(doc);
    return NextResponse.json({ id: docRef.id }, { status: 201 });
  } catch (error) {
    console.error("[api/rrhh/contratos/anexos POST] Error:", error);
    return NextResponse.json(
      { error: "Error al guardar el anexo." },
      { status: 500 },
    );
  }
}
