import { NextResponse } from "next/server";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { APUService } from "@/lib/services/APUService";
import { APURepository } from "@/lib/repositories/APURepository";
import { APU } from "@/types/apu";

const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);
const apuService = new APUService();
const apuRepo = new APURepository();

async function authenticate(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.split("Bearer ")[1];
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    return payload.sub || null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const tenantId = await authenticate(req);
  if (!tenantId) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  try {
    // Para simplificar MVP, listamos todo usando el repo.
    // Necesitamos agregar listByTenant a APURepository.
    const apus = await apuRepo.listByTenant(tenantId);
    return NextResponse.json(apus);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const tenantId = await authenticate(req);
  if (!tenantId) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  try {
    const body = await req.json();
    const apuData: Omit<APU, "costoDirecto" | "recursosIds"> = {
      ...body,
      tenantId: tenantId,
      id: Math.random().toString(36).substring(2, 15), // Temporary ID until runTransaction for APU codes if needed
      // Si no envían código, generamos uno simple. Idealmente igual que MAT-
      codigo: body.codigo || `APU-${Math.floor(Math.random() * 9999).toString().padStart(4, '0')}`,
      leyesSocialesPct: body.leyesSocialesPct || 0,
      detalles: body.detalles || [],
      rendimientoDiario: body.rendimientoDiario || 1,
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString()
    };

    const newApu = await apuService.createAPU(apuData);
    return NextResponse.json(newApu, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
