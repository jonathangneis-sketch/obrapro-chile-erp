import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { apuAdminRepository } from "@/lib/repositories/APUAdminRepository";
import { APU } from "@/types/apu";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { orgPersonalId } from "@/types/organizacion";
import { APUService } from "@/lib/services/APUService";

const apuService = new APUService();

export async function GET(req: Request) {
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

  try {
    const apus = await apuAdminRepository.listByOrganization(organizationId);
    return NextResponse.json(apus);
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error interno" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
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

  try {
    const body = await req.json();
    const apuId = crypto.randomUUID();
    const apuData = {
      ...body,
      organizationId: organizationId,
      id: apuId,
      codigo:
        body.codigo ||
        `APU-${crypto.randomUUID().substring(0, 8).toUpperCase()}`,
      leyesSocialesPct: body.leyesSocialesPct || 0,
      detalles: body.detalles || [],
      rendimientoDiario: body.rendimientoDiario || 1,
      estado: body.estado || "BORRADOR",
      version: body.version || 1,
      costoDirecto: 0,
      recursosIds: [],
    } as APU;
    // El costo directo y el índice `recursosIds` (que protege a un recurso en
    // uso de ediciones estructurales) los calcula el servidor, no el cliente.
    const apuCalculado =
      Array.isArray(apuData.detalles) &&
      apuData.detalles.every((d) => d?.recurso?.recursoId)
        ? apuService.calculateDirectCost(apuData)
        : apuData;

    // Use Admin SDK to bypass Client Security Rules (since 'apus' is missing in Prod rules)
    const db = adminDb();
    const batch = db.batch();
    const docRef = db.collection("apus").doc(apuId);

    const { detalles, ...cabecera } = apuCalculado;

    batch.set(docRef, {
      ...cabecera,
      creadoEn: new Date().toISOString(), // Usar ISO string para evitar mismatch con timestamps del cliente si se envia
      actualizadoEn: new Date().toISOString(),
    });

    if (detalles && detalles.length > 0) {
      const detallesRef = docRef.collection("detalles");
      detalles.forEach((detalle, i) => {
        const detId = detalle.id || `det_${i}`;
        batch.set(detallesRef.doc(detId), detalle);
      });
    }

    await batch.commit();

    return NextResponse.json(apuCalculado, { status: 201 });
  } catch (error) {
    console.error("APU Creation Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error interno" },
      { status: 400 },
    );
  }
}
