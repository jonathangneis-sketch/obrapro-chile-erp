/**
 * OBRAPRO CHILE — API: Memoria Técnica SEC
 * Ruta: GET /api/memoria?orgId=<id>  → lista memorias de la org
 *       POST /api/memoria             → guarda una memoria
 *
 * ✅ Autenticación, Rate limiting, Sanitización
 */

import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
  API_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import {
  sanitizeString,
  sanitizeRUT,
  sanitizePhone,
  sanitizeEmail,
  sanitizeNumber,
  sanitizeFirestoreValue,
  sanitizeOrgId,
} from "@/lib/security/sanitize";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";

// ── GET /api/memoria ─────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`memoria-get:${ip}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  const orgId = sanitizeOrgId(req.nextUrl.searchParams.get("orgId") ?? "");
  if (!orgId) return badRequestResponse("orgId requerido.");

  try {
    // Admin SDK — el SDK cliente corriendo server-side sin sesión Firebase
    // Auth asociada quedaba sujeto a las Firestore Rules y probablemente
    // fallaba en silencio (auditoría ago-2026).
    const snap = await adminDb()
      .collection("memoria_tecnica")
      .where("organizationId", "==", orgId)
      .orderBy("creadoEn", "desc")
      .limit(50)
      .get();
    const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return NextResponse.json(
      { memorias: docs },
      { headers: rateLimitHeaders(rl) },
    );
  } catch (err) {
    console.error("[/api/memoria GET]", err);
    return NextResponse.json(
      { error: "Error al obtener memorias." },
      { status: 500 },
    );
  }
}

// ── POST /api/memoria ────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`memoria-post:${ip}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Body JSON inválido.");
  }

  if (!body || typeof body !== "object")
    return badRequestResponse("Payload inválido.");

  const b = body as Record<string, unknown>;

  // Sanitizar todos los campos antes de persistir
  const doc = {
    organizationId: sanitizeOrgId(b.organizationId),
    propietario: {
      nombre: sanitizeString(b.propietario_nombre, 200),
      rut: sanitizeRUT(b.propietario_rut),
      telefono: sanitizePhone(b.propietario_telefono),
      email: sanitizeEmail(b.propietario_email),
    },
    emplazamiento: {
      calle: sanitizeString(b.calle, 200),
      numero: sanitizeString(b.numero, 20),
      depto: sanitizeString(b.depto, 20),
      comuna: sanitizeFirestoreValue(b.comuna),
      region: sanitizeFirestoreValue(b.region),
      rolSII: sanitizeString(b.rolSII, 30),
      lat: sanitizeNumber(b.lat, -90, 90),
      lng: sanitizeNumber(b.lng, -180, 180),
    },
    instalacion: {
      tipo: sanitizeFirestoreValue(b.tipo),
      voltaje: sanitizeString(b.voltaje, 20),
      potenciaKW: sanitizeNumber(b.potenciaKW, 0, 10_000),
      nCircuitos: sanitizeNumber(b.nCircuitos, 1, 100),
    },
    tablero: Array.isArray(b.tablero)
      ? (b.tablero as unknown[])
          .slice(0, 50)
          .map((c) => {
            if (!c || typeof c !== "object") return null;
            const circuit = c as Record<string, unknown>;
            return {
              nombre: sanitizeString(circuit.nombre, 100),
              tipo: sanitizeFirestoreValue(circuit.tipo),
              polos: sanitizeNumber(circuit.polos, 1, 4),
              amperios: sanitizeNumber(circuit.amperios, 1, 400),
              cable: sanitizeNumber(circuit.cable, 1, 500),
            };
          })
          .filter(Boolean)
      : [],
    profesional: {
      nombre: sanitizeString(b.prof_nombre, 200),
      rut: sanitizeRUT(b.prof_rut),
      titulo: sanitizeFirestoreValue(b.prof_titulo),
      reg: sanitizeString(b.prof_reg, 50),
    },
    creadoEn: FieldValue.serverTimestamp(),
    version: 1,
  };

  if (!doc.organizationId)
    return badRequestResponse("organizationId requerido.");

  try {
    const ref = await adminDb().collection("memoria_tecnica").add(doc);
    return NextResponse.json(
      { id: ref.id, ok: true },
      { status: 201, headers: rateLimitHeaders(rl) },
    );
  } catch (err) {
    console.error("[/api/memoria POST]", err);
    return NextResponse.json(
      { error: "Error al guardar la memoria técnica." },
      { status: 500 },
    );
  }
}
