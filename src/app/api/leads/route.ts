import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { LeadsRepository } from "@/lib/repositories/LeadsRepository";
import { erroresPorCampo, esSpam, leadSchema } from "@/components/landing/leadSchema";

/**
 * POST /api/leads — solicitud de demo desde la landing pública.
 *
 * Es una ruta PÚBLICA (no hay sesión: quien escribe aún no es cliente), así que
 * se defiende sola:
 *   1. Rate limit por IP (la infraestructura unificada: Upstash si está
 *      configurado, en memoria si no). El proxy ya aplica un límite general a
 *      /api; este es el específico y más estricto de este formulario.
 *   2. Tamaño máximo del cuerpo.
 *   3. Validación zod (misma que el modal).
 *   4. Honeypot: si viene relleno se responde éxito y NO se guarda nada.
 *   5. Solo ESCRIBE (vía LeadsRepository, Admin SDK). No lee datos de nadie y no
 *      devuelve nada guardado, solo `{ ok: true }`.
 */

export const runtime = "nodejs";

/** 5 solicitudes por IP cada 10 minutos: de sobra para una persona real. */
const LEADS_RATE_LIMIT = { maxRequests: 5, windowMs: 10 * 60_000 } as const;
/** Un lead válido pesa < 2 KB; 8 KB cubre el máximo permitido por campo. */
const LEADS_MAX_BYTES = 8 * 1024;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`leads:${ip}`, LEADS_RATE_LIMIT);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.max(1, Math.ceil(rl.resetInMs / 1000))) },
      },
    );
  }

  const declarado = Number(request.headers.get("content-length") ?? 0);
  if (declarado > LEADS_MAX_BYTES) {
    return NextResponse.json({ error: "Solicitud demasiado grande." }, { status: 413 });
  }

  let cuerpo: unknown;
  try {
    const texto = await request.text();
    if (texto.length > LEADS_MAX_BYTES) {
      return NextResponse.json({ error: "Solicitud demasiado grande." }, { status: 413 });
    }
    cuerpo = JSON.parse(texto);
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  const parsed = leadSchema.safeParse(cuerpo);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Revisa los datos del formulario.", campos: erroresPorCampo(parsed.error) },
      { status: 400 },
    );
  }

  if (esSpam(parsed.data)) {
    // Respuesta idéntica a la de un envío real: el bot no aprende nada.
    return NextResponse.json({ ok: true });
  }

  try {
    await LeadsRepository.registrar(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/leads] No se pudo guardar la solicitud:", error);
    return NextResponse.json(
      { error: "No pudimos registrar tu solicitud. Escríbenos a contacto@obrapro.cl." },
      { status: 500 },
    );
  }
}
