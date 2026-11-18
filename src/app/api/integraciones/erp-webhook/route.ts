import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { validarUrlSaliente } from "@/lib/security/urlSaliente";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";

/**
 * POST /api/integraciones/erp-webhook
 *
 * Dispara el webhook saliente hacia el ERP configurado por la org (Defontana,
 * Nubox, Clay, etc.) cuando un Estado de Pago pasa a "Facturado".
 *
 * Flujo:
 *  1. Verifica la sesión del usuario (token Firebase).
 *  2. Lee la configuración del webhook desde Firestore para la org del usuario.
 *  3. Envía el payload al webhookUrl con retry automático (3 intentos, backoff exp).
 *  4. Registra el resultado en Firestore (audit_log de integración).
 *
 * Body: { edp: EdpPayload }
 * EdpPayload incluye todos los campos relevantes del EDP para el ERP receptor.
 */

interface EdpPayload {
  proyectoId: string;
  proyectoNombre: string;
  numeroEdp: number;
  nombreCorto?: string;
  fechaCorte: string;
  fechaEmision: string;
  porcentajeAvanceAcumulado: number;
  montoNetoCobrado: number;
  iva: number;
  montoTotal: number;
  porcentajeRetencionGarantia: number;
  retencion: number;
  liquidoAPagar: number;
  estadoFlujo: string;
}

interface WebhookConfig {
  activo: boolean;
  webhookUrl: string;
  nombre: string; // "Defontana", "Nubox", etc.
  headers?: Record<string, string>; // Authorization, x-api-key, etc.
  timeoutMs?: number;
}

interface IntegrationLog {
  tipo: "ERP_WEBHOOK";
  evento: "EDP_FACTURADO";
  organizationId: string;
  webhookNombre: string;
  webhookUrl: string;
  intento: number;
  statusCode?: number;
  exito: boolean;
  errorMsg?: string;
  payload: EdpPayload;
  timestamp: string;
}

async function fetchWithRetry(
  url: string,
  body: object,
  headers: Record<string, string>,
  maxRetries: number,
  timeoutMs: number,
): Promise<{ ok: boolean; status: number; error?: string; intentos: number }> {
  let lastError = "";
  let lastStatus = 0;

  for (let i = 1; i <= maxRetries; i++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: controller.signal,
        // No seguir redirecciones: validarUrlSaliente solo valida la URL
        // inicial; un 30x hacia la red interna evadiría la protección SSRF.
        redirect: "manual",
      });

      clearTimeout(timer);
      lastStatus = res.status;

      if (res.ok) return { ok: true, status: res.status, intentos: i };

      lastError = `HTTP ${res.status}`;
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : "Error de red";
      lastStatus = 0;
    }

    if (i < maxRetries) {
      // Backoff exponencial: 500ms, 1500ms, 4500ms
      await new Promise((r) => setTimeout(r, 500 * Math.pow(3, i - 1)));
    }
  }

  return {
    ok: false,
    status: lastStatus,
    error: lastError,
    intentos: maxRetries,
  };
}

export async function POST(request: NextRequest) {
  // 1. Autenticación via Firebase Admin SDK
  const authHeader = request.headers.get("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : "";
  const cookieToken = request.cookies.get("__session")?.value ?? "";
  const idToken = bearerToken || cookieToken;

  let uid: string;
  let organizationId: string;
  let rolTenancy: string | undefined;

  try {
    if (!idToken) throw new Error("Sin token");
    const decoded = await adminAuth().verifyIdToken(idToken);
    uid = decoded.uid;
    organizationId = (decoded as Record<string, unknown>)
      .organizationId as string;
    if (!organizationId) throw new Error("Sin organizationId en el token");
    rolTenancy = (decoded as Record<string, unknown>).role as string | undefined;
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  // Disparar un webhook hacia un sistema externo es una escritura hacia afuera.
  const soloLectura = denyIfReadOnly(rolTenancy);
  if (soloLectura) return soloLectura;

  // 2. Parsear body
  let edp: EdpPayload;
  try {
    const body = (await request.json()) as { edp?: EdpPayload };
    if (!body.edp?.proyectoId || !body.edp?.numeroEdp) {
      return NextResponse.json(
        { error: "Payload inválido: falta proyectoId o numeroEdp" },
        { status: 400 },
      );
    }
    edp = body.edp;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  // 3. Leer configuración del webhook de la org
  let config: WebhookConfig | null = null;
  try {
    const db = adminDb();
    const snap = await db
      .collection("organizaciones")
      .doc(organizationId)
      .collection("config")
      .doc("erp_webhook")
      .get();

    if (snap.exists) config = snap.data() as WebhookConfig;
  } catch (err) {
    console.error("[erp-webhook] Error leyendo config:", err);
  }

  if (!config?.activo || !config.webhookUrl) {
    // No hay webhook configurado — devuelve 200 para no bloquear la UI
    return NextResponse.json({
      ok: false,
      motivo: "No hay webhook ERP configurado para esta organización.",
      ayuda: "Configura el webhook en Configuración → Integraciones ERP.",
    });
  }

  // 4. Construir payload estandarizado
  const outboundPayload = {
    origen: "ObraPro Chile",
    evento: "EDP_FACTURADO",
    timestamp: new Date().toISOString(),
    organizationId,
    edp: {
      ...edp,
      monedaIso: "CLP",
    },
  };

  // SEC-03: `webhookUrl` lo configura el tenant. Sin esta validación, el servidor
  // podía ser usado para leer la red interna (metadata de la instancia, servicios
  // locales, rangos privados) y la respuesta volvía al atacante en el body.
  // Se valida en cada envío, no al guardar la config: el DNS puede cambiar
  // entre que se guardó y que se usa, y ese es justamente el truco de rebinding.
  const destino = await validarUrlSaliente(config.webhookUrl);
  if (!destino.ok) {
    console.error(
      `[erp-webhook] Destino rechazado (${organizationId}): ${destino.motivo} — ${config.webhookUrl}`,
    );
    return NextResponse.json(
      {
        ok: false,
        motivo:
          "El webhook configurado apunta a un destino no permitido por seguridad (red interna o esquema no válido). Corrige la URL en Configuración → Integraciones ERP.",
      },
      { status: 400 },
    );
  }

  // 5. Enviar con retry
  const timeoutMs = config.timeoutMs ?? 8000;
  const result = await fetchWithRetry(
    destino.url.toString(),
    outboundPayload,
    config.headers ?? {},
    3,
    timeoutMs,
  );

  // 6. Guardar log de auditoría
  const logEntry: IntegrationLog = {
    tipo: "ERP_WEBHOOK",
    evento: "EDP_FACTURADO",
    organizationId,
    webhookNombre: config.nombre,
    webhookUrl: config.webhookUrl,
    intento: result.intentos,
    statusCode: result.status || undefined,
    exito: result.ok,
    errorMsg: result.error,
    payload: edp,
    timestamp: new Date().toISOString(),
  };

  try {
    await adminDb()
      .collection("integration_logs")
      .add({ ...logEntry, _uid: uid });
  } catch (logErr) {
    console.error("[erp-webhook] Error escribiendo log:", logErr);
  }

  if (result.ok) {
    return NextResponse.json({
      ok: true,
      erp: config.nombre,
      intentos: result.intentos,
      status: result.status,
    });
  }

  // Webhook falló (no es error nuestro, es del ERP destino)
  return NextResponse.json(
    {
      ok: false,
      erp: config.nombre,
      error: result.error,
      intentos: result.intentos,
    },
    { status: 502 },
  );
}
