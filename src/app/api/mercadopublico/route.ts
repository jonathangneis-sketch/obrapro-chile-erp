/**
 * OBRAPRO CHILE — API: Proxy Mercado Público (ChileCompra)
 * GET /api/mercadopublico?fecha=DDMMYYYY
 *
 * Proxy inverso a la API pública de licitaciones de ChileCompra. Oculta el
 * ticket del organismo (nunca se expone al navegador).
 * ✅ Auth (verifyRequestAuth) + Rate limit + Sanitización de la fecha.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
  API_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";

export async function GET(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;
  const invitado = denyIfAnonimo(authResult.payload);
  if (invitado) return invitado;

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`mercadopublico:${ip}`, API_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  const ticket = process.env.MERCADO_PUBLICO_TICKET;
  if (!ticket) {
    return NextResponse.json(
      {
        error: "TICKET_MISSING",
        message:
          "Falta configurar MERCADO_PUBLICO_TICKET en las variables de entorno.",
      },
      { status: 503, headers: rateLimitHeaders(rl) },
    );
  }

  // Fecha esperada: DDMMYYYY (8 dígitos). Se sanitiza a solo dígitos.
  const fecha = (req.nextUrl.searchParams.get("fecha") ?? "").replace(
    /[^0-9]/g,
    "",
  );
  if (fecha.length !== 8) {
    return badRequestResponse("El parámetro 'fecha' debe tener formato DDMMYYYY.");
  }

  try {
    const apiUrl = `https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?fecha=${fecha}&ticket=${ticket}`;
    const res = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error: "API_ERROR",
          message: `Mercado Público respondió ${res.status}. Intenta nuevamente.`,
        },
        { status: 502, headers: rateLimitHeaders(rl) },
      );
    }

    const data = await res.json();
    return NextResponse.json(data, {
      headers: {
        ...rateLimitHeaders(rl),
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    console.error("[/api/mercadopublico]", error);
    return NextResponse.json(
      {
        error: "API_ERROR",
        message: "No se pudo conectar con Mercado Público (timeout o red).",
      },
      { status: 503, headers: rateLimitHeaders(rl) },
    );
  }
}
