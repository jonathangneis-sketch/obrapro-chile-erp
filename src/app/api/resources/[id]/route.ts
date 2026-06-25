import { NextResponse } from "next/server";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { ResourceService } from "@/lib/services/ResourceService";

const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);
const resourceService = new ResourceService();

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

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const tenantId = await authenticate(req);
  if (!tenantId) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  try {
    const body = await req.json();
    const { id } = await params;

    // Validación extra: asegurarse de que el recurso pertenece al tenant
    const existing = await resourceService.getResource(id);
    if (!existing || existing.tenantId !== tenantId) {
      return NextResponse.json({ error: "Recurso no encontrado o no autorizado." }, { status: 404 });
    }

    if (body.action === "activate") {
      await resourceService.activateResource(id);
    } else if (body.action === "deactivate") {
      await resourceService.deactivateResource(id);
    } else {
      await resourceService.updateResource(id, body);
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    if (error.message.includes("RECURSO_EN_USO")) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
