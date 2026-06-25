import { NextResponse } from "next/server";
import { APUService } from "@/lib/services/APUService";
import { APURepository } from "@/lib/repositories/APURepository";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";

const apuService = new APUService();
const apuRepo = new APURepository();

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`apus:${auth.uid}:${ip}`, RATE_LIMIT_CONFIGS.DEFAULT);
  if (!rl.allowed) return NextResponse.json({ error: "Demasiadas solicitudes." }, { status: 429 });
  const organizationId = auth.uid;
  const { id } = await params;

  try {
    const apu = await apuRepo.getById(id);
    if (!apu || apu.organizationId !== organizationId) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }
    return NextResponse.json(apu as object);
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Error interno" }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const forbidden = denyIfReadOnly(auth.role);
  if (forbidden) return forbidden;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`apus:${auth.uid}:${ip}`, RATE_LIMIT_CONFIGS.DEFAULT);
  if (!rl.allowed) return NextResponse.json({ error: "Demasiadas solicitudes." }, { status: 429 });
  const organizationId = auth.uid;
  const { id } = await params;

  try {
    const existing = await apuRepo.getById(id);
    if (!existing || existing.organizationId !== organizationId) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }

    const body = await req.json();

    // El servicio recalculará automáticamente si se envían detalles
    await apuService.updateAPU(id, body);

    // Retornamos el APU actualizado
    const updated = await apuRepo.getById(id);
    return NextResponse.json(updated);
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Error interno" }, { status: 400 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const forbidden = denyIfReadOnly(auth.role);
  if (forbidden) return forbidden;
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`apus:${auth.uid}:${ip}`, RATE_LIMIT_CONFIGS.DEFAULT);
  if (!rl.allowed) return NextResponse.json({ error: "Demasiadas solicitudes." }, { status: 429 });
  const organizationId = auth.uid;
  const { id } = await params;

  try {
    const existing = await apuRepo.getById(id);
    if (!existing || existing.organizationId !== organizationId) {
      return NextResponse.json({ error: "APU no encontrado" }, { status: 404 });
    }

    await apuRepo.delete(id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Error interno" }, { status: 400 });
  }
}
