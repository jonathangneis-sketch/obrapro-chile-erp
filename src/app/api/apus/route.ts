import { NextResponse } from "next/server";
import { APUService } from "@/lib/services/APUService";
import { APURepository } from "@/lib/repositories/APURepository";
import { APU } from "@/types/apu";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";

const apuService = new APUService();
const apuRepo = new APURepository();

export async function GET(req: Request) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`apus:${auth.uid}:${ip}`, RATE_LIMIT_CONFIGS.DEFAULT);
  if (!rl.allowed) return NextResponse.json({ error: "Demasiadas solicitudes." }, { status: 429 });
  const organizationId = auth.uid;

  try {
    // Para simplificar MVP, listamos todo usando el repo.
    // Necesitamos agregar listByOrganization a APURepository.
    const apus = await apuRepo.listByOrganization(organizationId);
    return NextResponse.json(apus);
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Error interno" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const forbidden = denyIfReadOnly(auth.role);
  if (forbidden) return forbidden;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`apus:${auth.uid}:${ip}`, RATE_LIMIT_CONFIGS.DEFAULT);
  if (!rl.allowed) return NextResponse.json({ error: "Demasiadas solicitudes." }, { status: 429 });
  const organizationId = auth.uid;

  try {
    const body = await req.json();
    const apuData: Omit<APU, "costoDirecto" | "recursosIds"> = {
      ...body,
      organizationId: organizationId,
      id: crypto.randomUUID(),
      codigo: body.codigo || `APU-${crypto.randomUUID().substring(0, 8).toUpperCase()}`,
      leyesSocialesPct: body.leyesSocialesPct || 0,
      detalles: body.detalles || [],
      rendimientoDiario: body.rendimientoDiario || 1,
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString()
    };

    const newApu = await apuService.createAPU(apuData);
    return NextResponse.json(newApu, { status: 201 });
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Error interno" }, { status: 400 });
  }
}
