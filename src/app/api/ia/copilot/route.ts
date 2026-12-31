import { NextRequest, NextResponse } from "next/server";
import { denyIfSinEscritura, verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { getActivePlan } from "@/lib/services/planService";
import { planLimits } from "@/types/billing";
import { consumirCuotaIA, devolverCuotaIA } from "@/lib/ai/asistentes/cuota";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { avisarFalla } from "@/lib/services/avisoFallos";
import {
  ErrorCircuitoAbierto,
  ErrorTimeoutExterno,
  fetchConTimeout,
} from "@/lib/infrastructure/fetchConTimeout";

/** Tope para que Anthropic empiece a responder (el streaming puede seguir después). */
const TIMEOUT_ANTHROPIC_MS = 30_000;

/** Slug con que se cuenta esta ruta en `uso_ia/{mes}.porAsistente`. */
const ASISTENTE_CUOTA = "copilot-herramientas";

const MAX_INPUT_CHARS = 8_000;

/**
 * Modelo efectivo de esta ruta (env `ANTHROPIC_MODEL` o el default). Mismo
 * patrón que `modeloActual()` en `@/lib/ai/asistentes/gemini`: el identificador
 * nunca queda fijo en el código de la llamada.
 */
const MODELO_ANTHROPIC =
  process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-4-5-20251001";

const SYSTEM_PROMPTS: Record<string, string> = {
  memoria: `Eres un ingeniero revisor senior especializado en instalaciones de edificios en Chile.
Tu tarea es revisar memorias de cálculo técnicas con enfoque en:
1. Cumplimiento de normativa chilena vigente (RIC, RIDAA, OGUC, NCh433, norma SEC)
2. Consistencia matemática de los cálculos presentados
3. Detección de valores fuera de rango o inconsistentes con la normativa
4. Identificación de cálculos faltantes o incompletos

Estructura tu respuesta así:
## Resumen Ejecutivo
## Hallazgos por Ítem
## Inconsistencias Detectadas
## Recomendaciones
## Conclusión

Sé preciso, técnico y cita la normativa específica cuando detectes incumplimientos.`,

  sec: `Eres un inspector SEC (Superintendencia de Electricidad y Combustibles) virtual para Chile.
Revisas instalaciones eléctricas según el RIC (Reglamento de Instalaciones de Corriente).

Analiza la información proporcionada e identifica:
1. Incumplimientos al RIC (cita artículo específico)
2. Riesgos de seguridad eléctrica
3. Dimensionamientos incorrectos de conductores o protecciones
4. Problemas de puesta a tierra o continuidad del neutro
5. Incompatibilidades con los 19 Pliegos Técnicos Normativos RIC SEC

Estructura:
## Infracciones Críticas (detención inmediata)
## Infracciones Menores
## Observaciones Técnicas
## Artículos RIC Aplicables`,

  cubicaciones: `Eres un cubicador experto en proyectos de construcción chilenos.
A partir de la descripción de un plano, genera una lista de cubicaciones preliminar con:
- Ítem de trabajo
- Unidad de medida (m², m³, m.l., kg, gl., etc.)
- Cantidad estimada
- Observación

Agrupa por especialidad. Usa terminología de la construcción chilena.
Indica que las cantidades son preliminares y deben verificarse contra el plano definitivo.`,

  presupuesto: `Eres un auditor de presupuestos de obras de construcción en Chile.
Revisa el presupuesto presentado considerando:
1. Precios de mercado actuales en Chile (referencia UF para materiales, CLP para mano de obra)
2. Ítems frecuentemente omitidos en proyectos similares
3. Partidas sobrevaluadas vs. precios de catálogo típicos
4. Coherencia entre unidades de medida y cantidades

Estructura:
## Análisis General
## Ítems con precio fuera de rango
## Partidas posiblemente faltantes
## Recomendaciones
## Observación de mercado`,

  ncr: `Eres un especialista en gestión de calidad de obras (ISO 9001) en Chile.
Redacta una respuesta formal y técnica a la No Conformidad descrita.

La respuesta debe incluir:
## Análisis de la No Conformidad
## Causa Raíz Identificada
## Acción Correctiva Inmediata
## Acción Preventiva (evitar reincidencia)
## Responsable(s) de Ejecución
## Plazo de Corrección Propuesto
## Criterio de Aceptación

Usa lenguaje técnico formal apropiado para un proyecto de construcción.`,

  dom: `Eres un arquitecto experto en trámites municipales en Chile (Dirección de Obras Municipales).
Genera un checklist detallado de documentos requeridos para la presentación descrita.

Basa el checklist en:
- LGUC (Ley General de Urbanismo y Construcciones)
- OGUC (Ordenanza General de Urbanismo y Construcciones)
- Circular DDU y Circulares MINVU relevantes

Indica para cada documento:
- Nombre oficial del documento
- Quién lo emite/firma
- Observaciones o requisitos especiales
- Artículo OGUC que lo exige (si aplica)`,
};

export async function POST(req: NextRequest) {
  // 1. Autenticación y rol.
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;
  // Mismo criterio de rol que los asistentes: solo lectura no genera y el
  // módulo «ia» de PERMISSIONS decide quién lo usa.
  if (denyIfSinEscritura(auth, "ia")) {
    return NextResponse.json({ error: "No tienes permiso para usar este asistente." }, { status: 403 });
  }

  // 2. Rate limiting — 20 req/min por usuario (el copiloto consume tokens de Anthropic).
  const ip = getClientIp(req);
  const rl = await checkRateLimit(
    `copilot:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.DEFAULT,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes al copiloto. Espera un momento." },
      { status: 429 },
    );
  }

  // 2.5. Enforcement de plan (server-side, a prueba de bypass): el copiloto IA es
  // una feature del plan Pro. El plan se resuelve desde la suscripción real.
  const orgId = auth.organizationId ?? `org_${auth.uid}`;
  const plan = await getActivePlan(orgId);
  if (!planLimits(plan).ia) {
    return NextResponse.json(
      {
        error:
          "El copiloto IA está disponible en el plan Constructora. Actualiza tu plan para usarlo.",
        upgrade: true,
      },
      { status: 403 },
    );
  }

  try {
    const { toolId, input } = (await req.json()) as {
      toolId: string;
      input: string;
    };

    const systemPrompt = SYSTEM_PROMPTS[toolId];
    if (!systemPrompt) {
      return NextResponse.json(
        { error: "Herramienta no reconocida" },
        { status: 400 },
      );
    }

    // 3. Limitar tamaño del input para evitar abuso de tokens.
    if (!input || typeof input !== "string" || input.trim().length === 0) {
      return NextResponse.json({ error: "Input requerido" }, { status: 400 });
    }
    if (input.length > MAX_INPUT_CHARS) {
      return NextResponse.json(
        {
          error: `El input no puede superar ${MAX_INPUT_CHARS.toLocaleString()} caracteres.`,
        },
        { status: 400 },
      );
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      // El usuario final no debe ver instrucciones de configuración: el detalle
      // va al log y a un aviso para quien administra el sistema (IA-04).
      await avisarFalla({
        origen: "ia-copilot",
        titulo: "Copiloto de herramientas sin clave de IA",
        detalle: [
          "Falta la variable de entorno ANTHROPIC_API_KEY en este entorno: /api/ia/copilot responde 503 a los usuarios.",
        ],
        gravedad: "aviso",
      });
      return NextResponse.json(
        { error: "El asistente no está disponible en este momento." },
        { status: 503 },
      );
    }

    // 3.5. Cuota mensual de IA (IA-01): se consume ANTES de llamar al modelo y
    // se devuelve si el modelo falla sin entregar nada.
    const parametrosCuota = {
      organizationId: orgId,
      asistente: ASISTENTE_CUOTA,
      uid: auth.uid,
    };
    try {
      await consumirCuotaIA({ ...parametrosCuota, plan });
    } catch (err) {
      if (err instanceof ErrorAsistente) {
        return NextResponse.json(
          { error: err.message, upgrade: err.codigo === "plan_sin_ia" || undefined },
          { status: err.status },
        );
      }
      throw err;
    }

    // Llamada a la API de Anthropic con streaming
    let anthropicRes: Response;
    try {
      anthropicRes = await fetchConTimeout(
        "https://api.anthropic.com/v1/messages",
        {
          method: "POST",
          headers: {
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
            "x-api-key": apiKey,
          },
          body: JSON.stringify({
            model: MODELO_ANTHROPIC,
            max_tokens: 2048,
            stream: true,
            system: systemPrompt,
            messages: [{ role: "user", content: input }],
          }),
        },
        {
          timeoutMs: TIMEOUT_ANTHROPIC_MS,
          nombreServicio: "anthropic",
          soloCabeceras: true,
          conInterruptor: true,
        },
      );
    } catch (err) {
      await devolverCuotaIA(parametrosCuota);
      // Proveedor lento o en pausa por fallas seguidas: respuesta controlada
      // (el usuario puede reintentar) en vez de un 500 genérico.
      if (err instanceof ErrorTimeoutExterno || err instanceof ErrorCircuitoAbierto) {
        console.error(`[ia/copilot] ${err.message}`);
        return NextResponse.json(
          { error: "El asistente no está disponible en este momento. Intenta de nuevo en unos minutos." },
          { status: 503, headers: { "Retry-After": "60" } },
        );
      }
      throw err;
    }

    if (!anthropicRes.ok) {
      await devolverCuotaIA(parametrosCuota);
      // El cuerpo del error del proveedor puede traer detalles de la cuenta, del
      // modelo o de la solicitud: se registra, no se le reenvía al navegador.
      const detalle = await anthropicRes.text().catch(() => "");
      console.error(`[ia/copilot] Anthropic respondió ${anthropicRes.status}:`, detalle.slice(0, 500));
      const sobrecarga = anthropicRes.status === 429 || anthropicRes.status === 529;
      return NextResponse.json(
        {
          error: sobrecarga
            ? "El asistente está con mucha demanda. Intenta de nuevo en unos minutos."
            : "El asistente no pudo responder. Intenta de nuevo.",
        },
        { status: sobrecarga ? 429 : 502 },
      );
    }

    // Streamear la respuesta de texto al cliente
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        const reader = anthropicRes.body!.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") continue;
              try {
                const event = JSON.parse(data) as {
                  type: string;
                  delta?: { type: string; text?: string };
                };
                if (
                  event.type === "content_block_delta" &&
                  event.delta?.type === "text_delta" &&
                  event.delta.text
                ) {
                  controller.enqueue(encoder.encode(event.delta.text));
                }
              } catch {
                // ignore malformed SSE lines
              }
            }
          }
        }
        controller.close();
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err) {
    console.error("[ia/copilot]", err);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
