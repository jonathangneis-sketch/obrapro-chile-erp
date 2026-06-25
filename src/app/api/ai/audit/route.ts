import { NextResponse } from 'next/server';
import { ragEngine } from '@/lib/ai/rag-engine';
import { verifyRequestAuth } from '@/lib/auth/apiAuth';
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from '@/lib/infrastructure/rateLimiter';

/**
 * API ENDPOINT: AUDITORÍA TÉCNICA IA
 * Recibe un contexto de proyecto o documento y devuelve un análisis normativo.
 */

export async function POST(req: Request) {
  // ── Auth ──────────────────────────────────────────────────────────────────────
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;

  // ── Rate Limiting ─────────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rateLimit = await checkRateLimit(`audit:${auth.uid}:${ip}`, RATE_LIMIT_CONFIGS.AI);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `Demasiadas solicitudes. Intenta de nuevo en ${Math.ceil(rateLimit.resetInMs / 1000)} segundos.` },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rateLimit.resetInMs / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  try {
    const { content, domain, projectContext } = await req.json();

    if (!content) {
      return NextResponse.json({ error: 'Contenido no proporcionado' }, { status: 400 });
    }

    const analysis = await ragEngine.queryNormativa(content, domain || 'ALL');

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      analysis: {
        ...analysis,
        summary: `Se ha analizado el documento bajo la normativa ${domain || 'chilena vigente'}.`,
        complianceStatus: analysis.confidence > 0.8 ? 'VALIDADO' : 'REQUIERE REVISIÓN HUMANA'
      },
      context: projectContext || {}
    });
  } catch {
    // No loguear error — evita exponer stack traces de la IA en logs del servidor
    return NextResponse.json({ error: 'Error interno en el motor de auditoría.' }, { status: 500 });
  }
}
