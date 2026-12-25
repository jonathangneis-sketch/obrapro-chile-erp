import { NextRequest, NextResponse } from "next/server";
import { flowConfigured } from "@/lib/services/flowService";
import { procesarPagoFlow } from "@/lib/services/billingProcesador";
import { checkRateLimitAsync } from "@/lib/security/rateLimit";
import { getClientIP } from "@/lib/security/apiAuth";

/**
 * GET | POST /api/billing/retorno
 *
 * Destino de `urlReturn` de Flow: aquí vuelve el usuario después de pagar (o de
 * abandonar). COB-07.
 *
 * Por qué es una ruta y no la página directamente:
 *  · La documentación de Flow no precisa si vuelve por GET o por POST; una
 *    página de Next no recibe POST, esta ruta acepta ambos y lee el `token`.
 *  · La cookie de sesión es `SameSite=strict`: si respondiéramos con un
 *    redirect 303, la navegación sigue marcada como "de otro sitio" y el
 *    middleware puede no ver la cookie y mandar a /login. Respondiendo con una
 *    página HTML 200 que se redirige sola (`meta refresh`), la navegación
 *    siguiente la inicia nuestro propio documento (mismo sitio) y la cookie va.
 *
 * Además consulta el estado REAL del pago a Flow (misma función que el webhook,
 * idempotente) para decirle al usuario cómo terminó y para que el plan no
 * dependa solo del aviso de confirmación. Nunca confía en nada que venga en la
 * llamada salvo el `token`, que solo se usa para consultar a Flow.
 *
 * Resultado hacia la pantalla: `?status=ok|pendiente|error`.
 */
export const runtime = "nodejs";

type Destino = "ok" | "pendiente" | "error";

function paginaDeRedireccion(destino: Destino): NextResponse {
  const url = `/dashboard/billing?status=${destino}`;
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${url}"><title>Volviendo a ObraPro</title></head><body style="font-family:system-ui,sans-serif;padding:2rem"><p>Volviendo a ObraPro… Si no avanza, <a href="${url}">haz clic aquí</a>.</p></body></html>`;
  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

async function leerToken(request: NextRequest): Promise<string | null> {
  const desdeUrl = request.nextUrl.searchParams.get("token");
  if (desdeUrl) return desdeUrl;
  if (request.method !== "POST") return null;
  try {
    const tipo = request.headers.get("content-type") ?? "";
    if (tipo.includes("application/x-www-form-urlencoded")) {
      return new URLSearchParams(await request.text()).get("token");
    }
    if (tipo.includes("application/json")) {
      const body = (await request.json()) as { token?: unknown };
      return typeof body.token === "string" ? body.token : null;
    }
  } catch {
    /* sin token legible */
  }
  return null;
}

async function manejar(request: NextRequest): Promise<NextResponse> {
  const rl = await checkRateLimitAsync(`billing-retorno:${getClientIP(request)}`, {
    windowMs: 60_000,
    max: 30,
  });
  const token = await leerToken(request);
  if (!rl.allowed || !token || !flowConfigured()) return paginaDeRedireccion("pendiente");

  try {
    const r = await procesarPagoFlow(token);
    switch (r.resultado) {
      case "activada":
      case "ya_pagada":
        return paginaDeRedireccion("ok");
      case "rechazada":
      case "anulada":
        return paginaDeRedireccion("error");
      default:
        // pendiente, revision_manual, sin_orden, token_desconocido: la pantalla
        // sigue consultando el estado y no ofrece pagar de nuevo.
        return paginaDeRedireccion("pendiente");
    }
  } catch (error) {
    // Flow o la base no respondieron: no es un fallo del pago. El webhook de
    // confirmación (con reintentos) sigue siendo el camino principal.
    console.warn(
      "[billing/retorno] No se pudo consultar el estado del pago:",
      error instanceof Error ? error.message : "error",
    );
    return paginaDeRedireccion("pendiente");
  }
}

export const GET = manejar;
export const POST = manejar;
