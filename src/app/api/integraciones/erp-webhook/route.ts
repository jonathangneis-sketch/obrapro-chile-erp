import { limitar } from "@/lib/security/limiteUsuario";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { validarUrlSaliente } from "@/lib/security/urlSaliente";
import { denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";

/**
 * POST /api/integraciones/erp-webhook
 *
 * Dispara el webhook saliente hacia el ERP configurado por la org (Defontana,
 * Nubox, Clay, etc.) cuando un Estado de Pago pasa a "Facturado".
 *
 * Flujo:
 *  1. Verifica la sesión del usuario (token Firebase).
 *  2. Lee la configuración del webhook desde Firestore para la org del usuario.
 *  3. Carga el EDP desde Firestore (Admin SDK) y verifica que su proyecto
 *     pertenece a la organización de la sesión.
 *  4. Envía el payload al webhookUrl con retry automático (3 intentos, backoff exp).
 *  5. Registra el resultado en Firestore (audit_log de integración).
 *
 * Body: { edp: { proyectoId, id? , numeroEdp? } }
 *   El cliente solo indica QUÉ estado de pago es: `proyectoId` más el `id` del
 *   documento (o, por compatibilidad con el contrato anterior, el correlativo
 *   `numeroEdp` dentro del proyecto). Todo lo demás que mande se IGNORA: el
 *   `EdpPayload` que recibe el ERP lo arma el servidor con lo guardado en
 *   `proyectos/{id}/estados_de_pago/{edpId}`. Antes se reenviaba tal cual el
 *   objeto del cliente (campos arbitrarios, sin tope de tamaño, sin comprobar
 *   que el EDP existiera ni fuera de la organización) y se guardaba en el log.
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

// ── Identificación del EDP pedido por el cliente ─────────────────────────────

/**
 * Id de documento Firestore acotado: no vacío, sin "/" (no salir de la
 * colección) y sin los ids que Firestore prohíbe (".", ".." y `__algo__`), que
 * harían lanzar al SDK y terminarían en un 500 en vez de un 400.
 */
function idDocumento(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const id = v.trim();
  if (!id || id.length > 200 || id.includes("/")) return null;
  if (id === "." || id === ".." || /^__.*__$/.test(id)) return null;
  return id;
}

/** Correlativo del EDP: entero positivo, como número o texto numérico. */
function correlativo(v: unknown): number | null {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : null;
}

// ── Armado del payload con datos del servidor ────────────────────────────────

const numero = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Fecha como texto: tolera `Timestamp`/`Date` de EDP antiguos (el contrato es ISO). */
function texto(v: unknown): string {
  if (typeof v === "string") return v;
  if (v instanceof Date) return v.toISOString();
  if (v && typeof (v as { toDate?: unknown }).toDate === "function") {
    return (v as { toDate: () => Date }).toDate().toISOString();
  }
  return "";
}

type ResultadoEdp =
  | { ok: true; edp: EdpPayload }
  | { ok: false; status: number; error: string };

/**
 * Lee el EDP con el Admin SDK y lo traduce al contrato `EdpPayload` del ERP.
 *
 * Los nombres del contrato no coinciden con los del documento (`iva` ←
 * `montoIvaCobrado`, `montoTotal` ← `montoTotalCobrado`, `retencion` ←
 * `montoRetencionGarantia`, `liquidoAPagar` ← `montoLiquidoAPagar`,
 * `estadoFlujo` ← `flujoEstado`, `proyectoNombre` ← `proyectos/{id}.nombre`):
 * esos eran los campos que antes armaba el cliente.
 *
 * Proyecto inexistente, de otra organización o EDP inexistente dan la MISMA
 * respuesta 404 (mismo criterio que `/api/proyectos/[id]/partes-diarios`): no se
 * puede usar la ruta para saber qué ids existen en otras organizaciones.
 */
async function cargarEdpDelServidor(
  organizationId: string,
  proyectoId: string,
  pedido: { id: string | null; numeroEdp: number | null },
): Promise<ResultadoEdp> {
  const noEncontrado: ResultadoEdp = {
    ok: false,
    status: 404,
    error: "Estado de pago no encontrado.",
  };

  const proyectoRef = adminDb().collection("proyectos").doc(proyectoId);
  const proyectoSnap = await proyectoRef.get();
  const proyecto = proyectoSnap.data();
  if (!proyectoSnap.exists || proyecto?.organizationId !== organizationId) {
    return noEncontrado;
  }

  const edps = proyectoRef.collection("estados_de_pago");
  let edpDoc: Record<string, unknown> | undefined;
  if (pedido.id) {
    const snap = await edps.doc(pedido.id).get();
    if (!snap.exists) return noEncontrado;
    edpDoc = snap.data();
  } else {
    const snap = await edps.where("numeroEdp", "==", pedido.numeroEdp).limit(2).get();
    if (snap.empty) return noEncontrado;
    if (snap.size > 1) {
      return {
        ok: false,
        status: 409,
        error: "Hay más de un estado de pago con ese número en el proyecto: envía su id.",
      };
    }
    edpDoc = snap.docs[0].data();
  }
  if (!edpDoc) return noEncontrado;
  // El proyecto ya es de la org; si el EDP trae su propia marca, debe coincidir.
  if (edpDoc.organizationId && edpDoc.organizationId !== organizationId) {
    return noEncontrado;
  }

  return {
    ok: true,
    edp: {
      proyectoId,
      proyectoNombre: typeof proyecto?.nombre === "string" ? proyecto.nombre : "",
      numeroEdp: numero(edpDoc.numeroEdp),
      ...(typeof edpDoc.nombreCorto === "string" ? { nombreCorto: edpDoc.nombreCorto } : {}),
      fechaCorte: texto(edpDoc.fechaCorte),
      fechaEmision: texto(edpDoc.fechaEmision),
      porcentajeAvanceAcumulado: numero(edpDoc.porcentajeAvanceAcumulado),
      montoNetoCobrado: numero(edpDoc.montoNetoCobrado),
      iva: numero(edpDoc.montoIvaCobrado),
      montoTotal: numero(edpDoc.montoTotalCobrado),
      porcentajeRetencionGarantia: numero(edpDoc.porcentajeRetencionGarantia),
      retencion: numero(edpDoc.montoRetencionGarantia),
      liquidoAPagar: numero(edpDoc.montoLiquidoAPagar),
      estadoFlujo:
        typeof edpDoc.flujoEstado === "string"
          ? edpDoc.flujoEstado
          : edpDoc.facturado === true
            ? "facturado"
            : "borrador",
    },
  };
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
  let rolAplicacion: string | undefined;
  let claims: { firebase?: unknown };

  try {
    if (!idToken) throw new Error("Sin token");
    const decoded = await verificarIdToken(idToken);
    uid = decoded.uid;
    claims = decoded;
    organizationId = (decoded as Record<string, unknown>)
      .organizationId as string;
    if (!organizationId) throw new Error("Sin organizationId en el token");
    rolTenancy = (decoded as Record<string, unknown>).role as string | undefined;
    rolAplicacion = (decoded as Record<string, unknown>).rolAplicacion as string | undefined;
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  // Disparar un webhook hacia un sistema externo es una escritura hacia afuera:
  // exige un rol que escriba en finanzas (el webhook avisa una facturación).
  const sinPermiso =
    denyIfAnonimo(claims) ??
    denyIfSinEscritura({ role: rolTenancy, rolAplicacion, organizationId }, "finanzas");
  if (sinPermiso) return sinPermiso;

  const tope = await limitar(`erp-webhook:${uid}`, 20);
  if (tope) return tope;

  // 2. Parsear body: del cliente solo se toma QUÉ estado de pago es. El resto
  //    de lo que mande dentro de `edp` se descarta (ver cabecera del archivo).
  let proyectoId: string;
  let pedido: { id: string | null; numeroEdp: number | null };
  try {
    const body = (await request.json()) as {
      edp?: { proyectoId?: unknown; id?: unknown; numeroEdp?: unknown };
    } | null;
    const pid = idDocumento(body?.edp?.proyectoId);
    const id = idDocumento(body?.edp?.id);
    const numeroEdp = correlativo(body?.edp?.numeroEdp);
    if (!pid || (!id && !numeroEdp)) {
      return NextResponse.json(
        {
          error:
            "Payload inválido: falta proyectoId o el identificador del EDP (id o numeroEdp)",
        },
        { status: 400 },
      );
    }
    proyectoId = pid;
    pedido = { id, numeroEdp };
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

  // 4. Cargar el EDP desde el servidor y comprobar que es de la organización de
  //    la sesión. Va después del chequeo de configuración para no gastar lecturas
  //    (ni cambiar la respuesta) en las orgs que no tienen webhook.
  let edp: EdpPayload;
  try {
    const cargado = await cargarEdpDelServidor(organizationId, proyectoId, pedido);
    if (!cargado.ok) {
      return NextResponse.json({ error: cargado.error }, { status: cargado.status });
    }
    edp = cargado.edp;
  } catch (err) {
    console.error("[erp-webhook] Error leyendo el EDP:", err);
    return NextResponse.json(
      { error: "No se pudo leer el estado de pago." },
      { status: 500 },
    );
  }

  // 5. Construir payload estandarizado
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

  // 6. Enviar con retry
  const timeoutMs = config.timeoutMs ?? 8000;
  const result = await fetchWithRetry(
    destino.url.toString(),
    outboundPayload,
    config.headers ?? {},
    3,
    timeoutMs,
  );

  // 7. Guardar log de auditoría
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
      // «HTTP 500» (lo que respondió el ERP) se muestra tal cual; un error de red
      // (ENOTFOUND, ECONNREFUSED…) no: distingue qué hosts existen y cuáles
      // aceptan conexión, y quien configura el webhook lo podría usar para
      // explorar la red desde nuestro servidor.
      error: /^HTTP \d{3}$/.test(result.error ?? "")
        ? result.error
        : "No se pudo conectar con el ERP.",
      intentos: result.intentos,
    },
    { status: 502 },
  );
}
