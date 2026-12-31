import { leyesSocialesDeApu } from "@/lib/apu/leyesSocialesDeApu";
import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { apuAdminRepository } from "@/lib/repositories/APUAdminRepository";
import { APU } from "@/types/apu";
import { verifyRequestAuth, denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { orgPersonalId } from "@/types/organizacion";
import { APUService } from "@/lib/services/APUService";
import { validarEntradaApu } from "@/lib/domain/apu/validarEntradaApu";
import { respuestaErrorInterno, respuestaErrorSolicitud } from "@/lib/api/respuestaError";
import { soloCamposPermitidos } from "@/lib/api/listaBlanca";
import { CAMPOS_EDITABLES_APU } from "@/lib/domain/apu/camposEditables";

const apuService = new APUService();

export async function GET(req: Request) {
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

  try {
    const apus = await apuAdminRepository.listByOrganization(organizationId);
    return NextResponse.json(apus);
  } catch (error: unknown) {
    return respuestaErrorInterno("api/apus GET", error, "No se pudieron cargar los APUs.");
  }
}

export async function POST(req: Request) {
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

  try {
    const recibido = await req.json();
    // Números inválidos darían NaN en el costo: se rechazan antes de guardar.
    const validacion = validarEntradaApu(recibido);
    if (!validacion.ok) {
      return NextResponse.json({ error: validacion.error }, { status: 400 });
    }
    // Lista blanca, como en PUT: nada más del cliente llega a la base.
    const body = soloCamposPermitidos(recibido, CAMPOS_EDITABLES_APU) as Partial<APU>;
    const apuId = crypto.randomUUID();
    const apuData = {
      ...body,
      organizationId: organizationId,
      id: apuId,
      codigo:
        body.codigo ||
        `APU-${crypto.randomUUID().substring(0, 8).toUpperCase()}`,
      // Sin el dato se usa el valor por defecto del motor: con 0 la mano de obra
      // salía sin leyes sociales. Un 0 escrito a propósito se respeta.
      leyesSocialesPct: leyesSocialesDeApu(body.leyesSocialesPct).pct,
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
    return respuestaErrorSolicitud("api/apus POST", error, "No se pudo crear el APU.");
  }
}
