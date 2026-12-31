import { NextResponse } from "next/server";
import { APUService } from "@/lib/services/APUService";
import { apuAdminRepository } from "@/lib/repositories/APUAdminRepository";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifyRequestAuth, denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { orgPersonalId } from "@/types/organizacion";
import { respuestaErrorInterno, respuestaErrorSolicitud } from "@/lib/api/respuestaError";
import { soloCamposPermitidos } from "@/lib/api/listaBlanca";
import { validarEntradaApu } from "@/lib/domain/apu/validarEntradaApu";
import type { APU } from "@/types/apu";

/**
 * Campos que el cliente puede editar en un APU. Quedan fuera `id`,
 * `organizationId`, `creadoEn`, `actualizadoEn` (los pone el servidor) y
 * `costoDirecto` / `recursosIds` (los recalcula el servidor desde `detalles`).
 */
const CAMPOS_EDITABLES_APU = [
  "codigo",
  "version",
  "estado",
  "descripcion",
  "unidad",
  "codigoClasificacion",
  "rendimientoDiario",
  "unidadRendimiento",
  "duracion",
  "leyesSocialesPct",
  "dependencies",
  "predecesoras",
  "sucesoras",
  "cuadrillaSugerida",
  "tipoActividad",
  "detalles",
] as const;

const apuService = new APUService();

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(
    `apus:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.DEFAULT,
  );
  if (!rl.allowed)
    return NextResponse.json(
      { error: "Demasiadas solicitudes." },
      { status: 429 },
    );
  // organizationId real desde el claim (un invitado tiene org ≠ org_{uid});
  // fallback legacy — antes usaba auth.uid directo, aislando APUs por
  // usuario individual en vez de compartirlos a nivel de organización.
  const organizationId = auth.organizationId ?? orgPersonalId(auth.uid);
  const { id } = await params;

  try {
    const apu = await apuAdminRepository.getById(organizationId, id);
    if (!apu) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }
    return NextResponse.json(apu as object);
  } catch (error: unknown) {
    return respuestaErrorInterno("api/apus/[id] GET", error, "No se pudo cargar el APU.");
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;
  const forbidden = denyIfSinEscritura(auth, "proyectos");
  if (forbidden) return forbidden;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(
    `apus:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.DEFAULT,
  );
  if (!rl.allowed)
    return NextResponse.json(
      { error: "Demasiadas solicitudes." },
      { status: 429 },
    );
  // organizationId real desde el claim (un invitado tiene org ≠ org_{uid});
  // fallback legacy — antes usaba auth.uid directo, aislando APUs por
  // usuario individual en vez de compartirlos a nivel de organización.
  const organizationId = auth.organizationId ?? orgPersonalId(auth.uid);
  const { id } = await params;

  try {
    const existing = await apuAdminRepository.getById(organizationId, id);
    if (!existing) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }

    const body = await req.json();
    // Números inválidos darían NaN en el costo: se rechazan antes de guardar.
    const validacion = validarEntradaApu(body);
    if (!validacion.ok) {
      return NextResponse.json({ error: validacion.error }, { status: 400 });
    }

    // Use Admin SDK to bypass Client Security Rules (since 'apus' is missing in Prod rules)
    const db = adminDb();
    const docRef = db.collection("apus").doc(id);
    
    // Instead of using apuService.updateAPU, we need to do the update via adminDb
    // Calculate new values:
    // Lista blanca: el body nunca puede cambiar organizationId, id ni creadoEn.
    const editable = soloCamposPermitidos(body, CAMPOS_EDITABLES_APU);
    const mergedAPU = {
      ...existing,
      ...editable,
      id: existing.id,
      organizationId: existing.organizationId,
    } as APU;
    const recalculated = apuService.calculateDirectCost(mergedAPU);

    // La cabecera no reescribe campos de identidad ni de tenencia.
    const { detalles, id: _id, organizationId: _org, creadoEn: _creado, ...cabecera } = recalculated;
    void _id;
    void _org;
    void _creado;
    
    const batch = db.batch();
    if (Object.keys(cabecera).length > 0) {
      batch.update(docRef, {
        ...cabecera,
        actualizadoEn: new Date().toISOString(),
      });
    }

    if (detalles) {
      // First, get all existing details to delete the ones that were removed
      const existingDetalles = await docRef.collection("detalles").get();
      const newDetallesIds = new Set(detalles.map((d) => d.id));
      
      existingDetalles.docs.forEach((docSnap) => {
        if (!newDetallesIds.has(docSnap.id)) {
          batch.delete(docSnap.ref);
        }
      });

      // Update or set current details
      detalles.forEach((detalle) => {
        batch.set(docRef.collection("detalles").doc(detalle.id), detalle);
      });
    }

    await batch.commit();

    return NextResponse.json(recalculated);
  } catch (error: unknown) {
    return respuestaErrorSolicitud("api/apus/[id] PUT", error, "No se pudo actualizar el APU.");
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;
  const forbidden = denyIfSinEscritura(auth, "proyectos");
  if (forbidden) return forbidden;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(
    `apus:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.DEFAULT,
  );
  if (!rl.allowed)
    return NextResponse.json(
      { error: "Demasiadas solicitudes." },
      { status: 429 },
    );
  // organizationId real desde el claim (un invitado tiene org ≠ org_{uid});
  // fallback legacy — antes usaba auth.uid directo, aislando APUs por
  // usuario individual en vez de compartirlos a nivel de organización.
  const organizationId = auth.organizationId ?? orgPersonalId(auth.uid);
  const { id } = await params;

  try {
    const existing = await apuAdminRepository.getById(organizationId, id);
    if (!existing) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }

    await apuAdminRepository.delete(organizationId, id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return respuestaErrorSolicitud("api/apus/[id] DELETE", error, "No se pudo eliminar el APU.");
  }
}
