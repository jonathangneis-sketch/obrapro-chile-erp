/**
 * OBRAPRO CHILE — Puente hacia n8n
 * POST /api/webhooks/n8n
 *
 * ── Correcciones de seguridad (08-ago-2026) ──────────────────────────────────
 * Esta ruta tenía dos problemas graves, ambos detectados en la auditoría
 * (GAP G-01):
 *
 * 1. SIN AUTENTICACIÓN. No verificaba absolutamente nada: cualquier persona en
 *    internet podía hacer POST con un JSON arbitrario y ObraPro lo reenviaba a
 *    la instancia de n8n configurada. El nombre del archivo ("webhooks") es
 *    engañoso: esto NO recibe eventos de un tercero — es la aplicación
 *    EMITIENDO hacia n8n, así que el llamador es siempre un usuario
 *    autenticado y debe demostrarlo.
 *
 * 2. ÉXITO FALSO. Si faltaba `N8N_WEBHOOK_URL` respondía
 *    `{ success: true, simulated: true }` con HTTP 200. El frontend mostraba
 *    "enviado correctamente" y el usuario creía haber exportado datos que
 *    nunca salieron del servidor. Un 200 que miente es peor que un error:
 *    el error se corrige, la mentira se descubre tarde.
 *
 * Ahora: exige JWT válido, exige un rol que
 * escriba en el módulo de proyectos, y devuelve 503
 * explícito cuando la integración no está configurada.
 */

import { NextResponse } from "next/server";
import { verifyRequestAuth, denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";

export async function POST(req: Request) {
  // ── 1. Autenticación ───────────────────────────────────────────────────────
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;

  // ── 2. Rol ─────────────────────────────────────────────────────────────────
  // Exportar hacia un sistema externo es una acción de escritura hacia afuera:
  // un miembro de solo lectura no debe poder dispararla.
  const forbidden = denyIfSinEscritura(auth, "proyectos");
  if (forbidden) return forbidden;
  // Una sesión anónima (la del QR de asistencia, que cualquiera puede abrir) o
  // sin empresa no exporta nada a la instancia de n8n.
  if (!auth.organizationId) {
    return NextResponse.json(
      { success: false, error: "Tu usuario no tiene una organización asignada." },
      { status: 403 },
    );
  }

  // ── 3. Rate limiting ───────────────────────────────────────────────────────
  // La ruta hace una llamada de red saliente por cada request: sin límite es
  // un amplificador de tráfico hacia la instancia de n8n del cliente.
  const ip = getClientIp(req);
  // Se reutiliza el perfil AI (10 req/min): no existe un perfil EXPORT en
  // RATE_LIMIT_CONFIGS y este caso tiene el mismo patrón — llamada saliente
  // costosa, disparada manualmente por un usuario.
  const rl = await checkRateLimit(
    `n8n:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.AI,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Intenta nuevamente en unos minutos." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.resetInMs / 1000)) },
      },
    );
  }

  // ── 4. Configuración ───────────────────────────────────────────────────────
  const n8nUrl = process.env.N8N_WEBHOOK_URL;
  if (!n8nUrl) {
    // 503, no 200. Ver punto 2 de la cabecera: nunca simular éxito.
    return NextResponse.json(
      {
        success: false,
        error: "Integración con n8n no configurada",
        message:
          "Falta la variable de entorno N8N_WEBHOOK_URL en el servidor. " +
          "No se envió nada — configúrala antes de reintentar.",
        code: "INTEGRATION_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  // ── 5. Cuerpo ──────────────────────────────────────────────────────────────
  let data: unknown;
  try {
    data = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Cuerpo de la petición inválido (JSON malformado)." },
      { status: 400 },
    );
  }

  // ── 6. Envío ───────────────────────────────────────────────────────────────
  try {
    const response = await fetch(n8nUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "ObraPro Enterprise OS",
        event: "cubicacion_exportada",
        // Trazabilidad: quién y de qué organización disparó la exportación.
        // Antes no se enviaba, así que en n8n era imposible saber el origen.
        emitidoPor: auth.uid,
        organizationId: auth.organizationId ?? null,
        emitidoEn: new Date().toISOString(),
        data,
      }),
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `n8n respondió con estado ${response.status}`,
          code: "N8N_ERROR",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[n8n] Error de comunicación:", error);
    return NextResponse.json(
      {
        success: false,
        error: "No se pudo comunicar con n8n. No se envió la información.",
        code: "N8N_UNREACHABLE",
      },
      { status: 502 },
    );
  }
}
