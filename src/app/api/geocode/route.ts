/**
 * OBRAPRO CHILE — API: Geocoding Proxy
 * Ruta: GET /api/geocode?q=<dirección>
 *
 * ✅ Autenticación: requiere cookie de sesión Firebase
 * ✅ Rate limiting: 10 req/min por IP
 * ✅ Sanitización: input sanitizado antes de reenviar a Nominatim
 * ✅ Proxy: oculta User-Agent y evita exponer API keys
 */

import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
  GEOCODE_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import { sanitizeString } from "@/lib/security/sanitize";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";

export async function GET(req: NextRequest) {
  // 1. Verificación criptográfica JWT
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;
  const invitado = denyIfAnonimo(authResult.payload);
  if (invitado) return invitado;

  // 2. Rate limiting por IP
  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`geocode:${ip}`, GEOCODE_RATE_LIMIT);
  const rlHeaders = rateLimitHeaders(rl);

  if (!rl.allowed) {
    return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));
  }

  // 3. Sanitizar y validar query
  const raw = req.nextUrl.searchParams.get("q") ?? "";
  const q = sanitizeString(raw, 200);

  if (!q || q.length < 3) {
    return badRequestResponse(
      "Dirección demasiado corta (mínimo 3 caracteres).",
    );
  }

  // 4. Proxy a Nominatim (server-side, sin exponer IP del cliente)
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "json");
    url.searchParams.set("q", q);
    url.searchParams.set("countrycodes", "cl");
    url.searchParams.set("limit", "5");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("accept-language", "es");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "ObraPro-Chile/1.0 (contacto@obrapro.cl)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: 300 }, // cache 5 min en edge
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Error del servicio de geocodificación. Intenta nuevamente." },
        { status: 502, headers: rlHeaders },
      );
    }

    const data = await res.json();

    return NextResponse.json(data, {
      status: 200,
      headers: {
        ...rlHeaders,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    console.error("[/api/geocode] Error:", message);
    return NextResponse.json(
      { error: "No se pudo conectar al servicio de mapas." },
      { status: 503, headers: rlHeaders },
    );
  }
}
