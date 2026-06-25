import { NextResponse } from "next/server";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { ResourceService } from "@/lib/services/ResourceService";

const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

// Cache the JWKS para decodificar JWT de Firebase
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

const resourceService = new ResourceService();

/**
 * Middleware in-file para validar JWT y extraer tenantId (userId)
 */
async function authenticate(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;

  const token = authHeader.split("Bearer ")[1];
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    // Por ahora el tenantId es el mismo userId hasta que se implementen organizaciones
    return payload.sub || null;
  } catch (error) {
    return null;
  }
}

export async function GET(req: Request) {
  const tenantId = await authenticate(req);
  if (!tenantId) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  try {
    const url = new URL(req.url);
    const status = url.searchParams.get("status") || "active";

    let resources = [];
    if (status === "inactive") {
      resources = await resourceService.listInactiveResources(tenantId);
    } else {
      resources = await resourceService.listActiveResources(tenantId);
    }

    return NextResponse.json(resources);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const tenantId = await authenticate(req);
  if (!tenantId) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  try {
    const body = await req.json();
    
    // Forzamos el tenantId desde el Token, ignorando el enviado por el cliente
    const resourceData = {
      ...body,
      tenantId: tenantId,
      id: Math.random().toString(36).substring(2, 15) // Generate pseudo-ID until we rely purely on Firestore .add()
    };

    const newResource = await resourceService.createResource(resourceData);
    return NextResponse.json(newResource, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
