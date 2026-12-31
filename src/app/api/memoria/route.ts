/**
 * OBRAPRO CHILE — API: Memoria Técnica SEC
 * Ruta: GET /api/memoria   → lista memorias de la organización del llamante
 *       POST /api/memoria  → guarda una memoria en la organización del llamante
 *
 * ✅ Autenticación, Rate limiting, Sanitización
 *
 * organizationId SIEMPRE se resuelve del claim JWT verificado
 * (verifyRequestAuth), nunca de query string ni body — antes ambos métodos
 * confiaban en un orgId/organizationId enviado por el cliente, lo que
 * permitía leer/escribir memoria_tecnica de OTRA organización (hallazgo P0,
 * auditoría 06-ago-2026, corregido en el mismo commit que este comentario).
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
} from "@/lib/security/sanitize";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";

// ── GET /api/memoria ─────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;
  const invitado = denyIfAnonimo(authResult.payload);
  if (invitado) return invitado;

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`memoria-get:${ip}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  // SEGURIDAD (auditoría 06-ago-2026): orgId se deriva del claim JWT
  // verificado (authResult), NUNCA del query string. Antes se leía
  // ?orgId=<id> directo del cliente — con Admin SDK (que ignora
  // firestore.rules) cualquier cuenta autenticada de CUALQUIER organización
  // podía leer la memoria_tecnica de otra con solo cambiar ese parámetro.
  // Mismo criterio ya aplicado en copiloto/route.ts, apus/route.ts y
  // resources/route.ts.
  const orgId = authResult.organizationId;
  if (!orgId)
    return badRequestResponse(
      "Tu cuenta no tiene una organización activa. Vuelve a iniciar sesión.",
    );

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
  const invitado = denyIfAnonimo(authResult.payload);
  if (invitado) return invitado;

  // SEGURIDAD (auditoría 06-ago-2026, H1): esta ruta escribe con Admin SDK,
  // que ignora firestore.rules (que sí exigen esOwnerOEditor para escribir
  // memoria_tecnica). Sin este chequeo, un miembro "lector" podía crear
  // memorias técnicas pese a que la UI de Equipo anuncia "Lector: solo
  // visualización" — mismo patrón ya usado en apus/route.ts.
  const forbidden = denyIfReadOnly(authResult.role);
  if (forbidden) return forbidden;

  // SEGURIDAD (auditoría 06-ago-2026): mismo criterio que el GET de arriba —
  // el organizationId de destino se resuelve del claim verificado, nunca del
  // body. Antes se guardaba doc.organizationId = body.organizationId, así
  // que cualquier cuenta autenticada podía escribir memoria_tecnica bajo el
  // organizationId de OTRA organización con solo cambiar ese campo.
  const orgId = authResult.organizationId;
  if (!orgId)
    return badRequestResponse(
      "Tu cuenta no tiene una organización activa. Vuelve a iniciar sesión.",
    );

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
    organizationId: orgId,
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
