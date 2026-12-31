import { NextResponse } from "next/server";
import { leerCuerpoJson, MENSAJE_CUERPO_NO_JSON } from "@/lib/infrastructure/leerCuerpoJson";
import { ragEngine } from "@/lib/ai/rag-engine";
import { denyIfSinEscritura, verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";

/**
 * API ENDPOINT: AUDITORÍA TÉCNICA IA
 * Recibe un contexto de proyecto o documento y devuelve un análisis normativo.
 */

export async function POST(req: Request) {
  // ── Auth ──────────────────────────────────────────────────────────────────────
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;
  // Mismo criterio de rol que los asistentes: solo lectura no genera y el
  // módulo «ia» de PERMISSIONS decide quién lo usa.
  if (denyIfSinEscritura(auth, "ia")) {
    return NextResponse.json({ error: "No tienes permiso para usar este asistente." }, { status: 403 });
  }

  // Consulta de pago por uso (cuota de Gemini): solo cuentas con organización.
  // Una sesión anónima (modo invitado) o sin organización no tiene plan ni
  // dueño a quien cargar el consumo, y el único freno era el rate limit.
  if (!auth.organizationId) {
    return NextResponse.json(
      { error: "Esta función requiere una cuenta con organización." },
      { status: 403 },
    );
  }

  // ── Rate Limiting ─────────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rateLimit = await checkRateLimit(
    `audit:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.AI,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Demasiadas solicitudes. Intenta de nuevo en ${Math.ceil(rateLimit.resetInMs / 1000)} segundos.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rateLimit.resetInMs / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  try {
    const lectura = await leerCuerpoJson(req);
    if (!lectura.ok) {
      return NextResponse.json({ error: MENSAJE_CUERPO_NO_JSON }, { status: 400 });
    }
    const { content, domain, projectContext } = lectura.cuerpo as {
      content?: string;
      domain?: "OGUC" | "RIC" | "RIDDA" | "ALL";
      projectContext?: Record<string, unknown>;
    };

    if (!content) {
      return NextResponse.json(
        { error: "Contenido no proporcionado" },
        { status: 400 },
      );
    }

    const analysis = await ragEngine.queryNormativa(content, domain || "ALL");

    // El motor RAG aún no está implementado (ver rag-engine.ts) — se
    // devuelve explícitamente sin certificar cumplimiento normativo alguno,
    // en vez de fabricar un "VALIDADO" a partir de una confianza fija.
    return NextResponse.json({
      success: false,
      timestamp: new Date().toISOString(),
      analysis: {
        ...analysis,
        summary:
          "El motor de auditoría normativa por IA no está implementado todavía.",
        complianceStatus: "NO_DISPONIBLE",
      },
      context: projectContext || {},
    });
  } catch {
    // No loguear error — evita exponer stack traces de la IA en logs del servidor
    return NextResponse.json(
      { error: "Error interno en el motor de auditoría." },
      { status: 500 },
    );
  }
}
