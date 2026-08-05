import { NextResponse } from "next/server";
import { APUService } from "@/lib/services/APUService";
import { APURepository } from "@/lib/repositories/APURepository";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { orgPersonalId } from "@/types/organizacion";

const apuService = new APUService();
const apuRepo = new APURepository();

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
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
    const apu = await apuRepo.getById(id);
    if (!apu || apu.organizationId !== organizationId) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }
    return NextResponse.json(apu as object);
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error interno" },
      { status: 500 },
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const forbidden = denyIfReadOnly(auth.role);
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
    const existing = await apuRepo.getById(id);
    if (!existing || existing.organizationId !== organizationId) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }

    const body = await req.json();

    // Use Admin SDK to bypass Client Security Rules (since 'apus' is missing in Prod rules)
    const db = adminDb();
    const docRef = db.collection("apus").doc(id);
    
    // Instead of using apuService.updateAPU, we need to do the update via adminDb
    // Calculate new values:
    const mergedAPU = { ...(existing as any), ...body };
    const recalculated = apuService.calculateDirectCost(mergedAPU);
    
    const { detalles, ...cabecera } = recalculated;
    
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
      const newDetallesIds = new Set(detalles.map((d: any) => d.id));
      
      existingDetalles.docs.forEach((docSnap) => {
        if (!newDetallesIds.has(docSnap.id)) {
          batch.delete(docSnap.ref);
        }
      });

      // Update or set current details
      detalles.forEach((detalle: any) => {
        batch.set(docRef.collection("detalles").doc(detalle.id), detalle);
      });
    }

    await batch.commit();

    return NextResponse.json(recalculated);
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error interno" },
      { status: 400 },
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const forbidden = denyIfReadOnly(auth.role);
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
    const existing = await apuRepo.getById(id);
    if (!existing || existing.organizationId !== organizationId) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }

    await apuRepo.delete(id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error interno" },
      { status: 400 },
    );
  }
}
