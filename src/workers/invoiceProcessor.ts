/**
 * PROCESADOR DE FACTURA ELECTRÓNICA (DTE) — worker de Cloud Tasks.
 *
 * ⚠ CORREGIDO (sep-2026). Lo que había acá antes era una simulación que
 * declaraba éxito:
 *
 *   · La firma real estaba comentada y sustituida por
 *     `const signedXml = \`<mock>Signed XML for ${invoiceId}</mock>\``.
 *   · La llamada al SII estaba comentada y sustituida por un literal
 *     `{ ok: true, result: { trackId: "12345" } }`.
 *   · Todas las escrituras a Firestore (estado, trackId, errores) estaban
 *     comentadas: no quedaba rastro de nada.
 *   · Y terminaba con `console.log("✅ FACTURA PROCESADA Y FIRMADA
 *     CORRECTAMENTE")` devolviendo `{ ok: true }`.
 *   · `getTenantSecret` devolvía el string `"MOCK_SECRET"` ante CUALQUIER
 *     error, de modo que el código de más abajo creía tener un certificado.
 *
 * Es el mismo patrón que ya se corrigió en el portal Ley Karín y en
 * `/api/rrhh/notificar`: un proceso con forma de trámite legal que no ejecuta
 * el trámite y responde que sí. En facturación es peor que en otros módulos,
 * porque el usuario queda creyendo que emitió un documento tributario ante el
 * SII: sin DTE válido, sin track ID, y con una venta que para el SII no existe.
 *
 * ── Criterio de esta corrección ─────────────────────────────────────────────
 * Se prefiere FALLAR FUERTE Y VISIBLE antes que devolver un éxito falso. Si
 * falta el certificado, faltan datos obligatorios del DTE o no hay endpoint del
 * SII configurado, esto registra el error en Firestore y devuelve `ok: false`
 * con una razón concreta. Nunca declara éxito sin una respuesta real del SII.
 *
 * ── Lo que TODAVÍA falta antes de emitir de verdad ──────────────────────────
 * Esto ya no miente, pero tampoco está listo para producción tributaria:
 *
 *   1. `signInvoice.ts` construye un DTE SIMPLIFICADO (su propio comentario lo
 *      dice: "... resto de nodos requeridos por SII"). Falta el detalle de
 *      líneas, referencias, y el timbre electrónico (TED) con su CAF.
 *   2. No hay gestión de folios CAF: un DTE sin folio autorizado no es válido.
 *   3. `callSii.ts` arma un sobre SOAP genérico y declaradamente hipotético;
 *      hay que ajustarlo a la especificación real de RecepcionDTE, incluyendo
 *      la autenticación por semilla y token del SII.
 *   4. Nada de esto es válido hasta pasar el ambiente de CERTIFICACIÓN del SII.
 *
 * Mientras esos cuatro puntos no estén resueltos, lo correcto es que el módulo
 * rechace explícitamente, que es lo que hace ahora.
 */
import { signInvoiceXml } from './signInvoice';
import { callSiiApi } from './callSii';
import { Firestore } from '@google-cloud/firestore';
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';

const firestore = new Firestore();
const secretClient = new SecretManagerServiceClient({ fallback: true });

/** Razones por las que una emisión puede rechazarse, para registrar y auditar. */
export type RazonRechazoDte =
  | 'missing_certificate'
  | 'missing_dte_fields'
  | 'sii_not_configured'
  | 'signing_failed'
  | 'sii_rejected'
  | 'invoice_not_found'
  | 'already_processed';

export interface ResultadoProcesoDte {
  ok: boolean;
  reason?: RazonRechazoDte;
  /** Detalle legible para el registro de auditoría. */
  detalle?: string;
  trackId?: string;
}

/**
 * Lee un secreto del tenant desde Secret Manager.
 *
 * Devuelve `null` cuando no está disponible. Antes devolvía la cadena
 * `"MOCK_SECRET"`, lo que hacía que el llamador creyera tener un certificado
 * real y siguiera adelante — un secreto inventado es peor que ninguno, porque
 * apaga la única comprobación que había.
 */
async function getTenantSecret(tenantId: string, name: string): Promise<string | null> {
  try {
    const secretName = `projects/${process.env.GCP_PROJECT_ID}/secrets/${tenantId}-${name}/versions/latest`;
    const [version] = await secretClient.accessSecretVersion({ name: secretName });
    return version.payload?.data?.toString('utf8') || null;
  } catch (error) {
    console.error(`[dte] No se pudo leer el secreto ${tenantId}-${name}:`, error);
    return null;
  }
}

/** Campos mínimos que el DTE necesita para siquiera intentar firmarse. */
const CAMPOS_DTE_OBLIGATORIOS = [
  'tipo_dte',
  'folio',
  'emisor_rut',
  'emisor_razon',
  'receptor_rut',
  'monto_neto',
  'iva',
  'monto_total',
] as const;

/**
 * Verifica que el payload traiga lo indispensable del DTE.
 *
 * El payload que arma `/api/v1/finance/invoices` hoy NO trae `folio`,
 * `emisor_rut`, `emisor_razon`, `monto_neto` ni `iva`. Firmar sin eso produce
 * un XML que el SII rechaza — y antes se firmaba igual (o más bien, se
 * simulaba firmar) sin que nadie se enterara.
 */
function camposDteFaltantes(datos: Record<string, unknown>): string[] {
  return CAMPOS_DTE_OBLIGATORIOS.filter((campo) => {
    const valor = datos[campo];
    return valor === undefined || valor === null || valor === '';
  });
}

/** Endpoint del SII configurado, o `null` si no hay ninguno real. */
function endpointSii(): string | null {
  const endpoint = process.env.SII_PROD_ENDPOINT || process.env.SII_HOMOLOG_ENDPOINT || null;
  if (!endpoint) return null;
  // Los placeholders de ejemplo no cuentan como configuración: apuntar ahí
  // devolvería errores de red que se confundirían con caídas del SII.
  if (endpoint.includes('example') || endpoint.includes('mock')) return null;
  return endpoint;
}

export interface InvoiceTaskPayload extends Record<string, unknown> {
  tenantId: string;
  invoiceId: string;
}

export async function processInvoiceTask(payload: InvoiceTaskPayload): Promise<ResultadoProcesoDte> {
  const { tenantId, invoiceId } = payload;
  const invoiceRef = firestore
    .collection('tenants')
    .doc(tenantId)
    .collection('invoices')
    .doc(invoiceId);

  /** Registra el desenlace en la factura. Nunca se omite: sin rastro no hay auditoría. */
  const registrar = async (campos: Record<string, unknown>) => {
    try {
      await invoiceRef.set({ ...campos, actualizadoEn: new Date().toISOString() }, { merge: true });
    } catch (err) {
      console.error(`[dte] No se pudo registrar el estado de ${invoiceId}:`, err);
    }
  };

  const rechazar = async (
    reason: RazonRechazoDte,
    detalle: string,
  ): Promise<ResultadoProcesoDte> => {
    console.error(`[dte] ${invoiceId} RECHAZADA (${reason}): ${detalle}`);
    await registrar({ status: 'ERROR', errorRazon: reason, errorDetalle: detalle });
    return { ok: false, reason, detalle };
  };

  // ── Idempotencia ──────────────────────────────────────────────────────────
  // Cloud Tasks reintenta. Sin esta comprobación, un reintento volvería a
  // enviar el mismo DTE al SII y generaría un duplicado tributario.
  const doc = await invoiceRef.get();
  if (!doc.exists) {
    return rechazar('invoice_not_found', `No existe la factura ${invoiceId} del tenant ${tenantId}.`);
  }
  const datosFactura = doc.data() ?? {};
  if (datosFactura.status === 'ENVIADA' || datosFactura.status === 'EN_PROCESO') {
    console.log(`[dte] ${invoiceId} ya está en estado ${datosFactura.status}: no se reprocesa.`);
    return { ok: true, reason: 'already_processed' };
  }

  // ── Precondiciones: si algo falta, se rechaza ANTES de tocar el SII ───────
  const datosDte = { ...datosFactura, ...payload };

  const faltantes = camposDteFaltantes(datosDte);
  if (faltantes.length > 0) {
    return rechazar(
      'missing_dte_fields',
      `Faltan campos obligatorios del DTE: ${faltantes.join(', ')}.`,
    );
  }

  const endpoint = endpointSii();
  if (!endpoint) {
    return rechazar(
      'sii_not_configured',
      'No hay endpoint del SII configurado (SII_PROD_ENDPOINT / SII_HOMOLOG_ENDPOINT).',
    );
  }

  const p12Base64 = await getTenantSecret(tenantId, 'sii_p12_base64');
  const p12Password = await getTenantSecret(tenantId, 'sii_p12_password');
  if (!p12Base64 || !p12Password) {
    return rechazar(
      'missing_certificate',
      `El tenant ${tenantId} no tiene certificado digital configurado en Secret Manager.`,
    );
  }

  await registrar({ status: 'EN_PROCESO', processingStartedAt: new Date().toISOString() });

  // ── Firma ─────────────────────────────────────────────────────────────────
  let signedXml: string;
  try {
    const p12Buffer = Buffer.from(p12Base64, 'base64');
    signedXml = await signInvoiceXml(datosDte, p12Buffer, p12Password);
  } catch (err: unknown) {
    // Antes esto caía en `signedXml = "<mock>...</mock>"` y seguía como si nada.
    const msg = err instanceof Error ? err.message : String(err);
    return rechazar('signing_failed', `Error al firmar el DTE: ${msg}`);
  }

  // ── Envío al SII ──────────────────────────────────────────────────────────
  try {
    const resp = await callSiiApi(signedXml, {
      siiEndpoint: endpoint,
      siiRUT: String(datosDte.emisor_rut),
    });

    if (!resp.ok) {
      return rechazar('sii_rejected', `El SII rechazó el DTE: ${JSON.stringify(resp.result)}`);
    }

    const trackId = (resp.result as { receptionResponse?: { trackId?: string } } | null)?.receptionResponse?.trackId ?? null;
    await registrar({
      status: 'ENVIADA',
      siiResponse: resp.result,
      siiTrackId: trackId,
      sentAt: new Date().toISOString(),
    });
    console.log(`[dte] ${invoiceId} enviada al SII. trackId=${trackId ?? 'sin trackId'}`);
    return { ok: true, trackId: trackId ?? undefined };
  } catch (err: unknown) {
    // Un error transitorio se relanza para que Cloud Tasks reintente; la
    // factura queda EN_PROCESO y el reintento la retoma.
    const errObj = err as { transient?: boolean; message?: string } | null;
    const msg = errObj?.message ?? String(err);
    if (errObj?.transient) {
      await registrar({ status: 'EN_PROCESO', ultimoErrorTransitorio: msg });
      throw err;
    }
    return rechazar('sii_rejected', `Error permanente al enviar al SII: ${msg}`);
  }
}
