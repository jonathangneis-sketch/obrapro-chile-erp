/**
 * WORKER HTTP de emisión de DTE — receptor de Cloud Tasks.
 *
 * ⚠ CORREGIDO (sep-2026): este endpoint NO verificaba nada. Cualquiera que
 * conociera (o adivinara) la URL de la Cloud Function podía hacer un POST y
 * disparar la emisión de una factura electrónica a nombre de cualquier tenant.
 * El módulo `verifyHmac.ts` con la comprobación ya existía y estaba escrito —
 * simplemente nadie lo llamaba desde acá. Es el mismo tipo de "cable suelto"
 * que documenta `src/__tests__/cableado.test.ts`.
 *
 * Ahora exige la cabecera `x-task-hmac`, calculada por quien encola con la
 * clave compartida. Sin clave configurada el worker NO arranca en modo
 * permisivo: rechaza todo con 503, porque un worker de facturación abierto es
 * peor que uno caído.
 */
import express from 'express';
import bodyParser from 'body-parser';
import { processInvoiceTask } from './invoiceProcessor';
import { verifyHmacHeader } from './verifyHmac';

const app = express();

// El cuerpo crudo es indispensable: el HMAC se calcula sobre los bytes
// exactos que se enviaron. Si se verificara sobre el JSON re-serializado,
// cualquier diferencia de orden o espaciado invalidaría firmas legítimas.
app.use(bodyParser.raw({ type: '*/*', limit: '1mb' }));

app.post('/', async (req, res) => {
  try {
    const hmacKey = process.env.TASKS_HMAC_KEY;
    if (!hmacKey) {
      console.error('[dte-worker] TASKS_HMAC_KEY no configurada: se rechaza la petición.');
      return res.status(503).send('Worker not configured');
    }

    const rawBody: Buffer = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}), 'utf8');

    const headerValue =
      (req.headers['x-task-hmac'] as string | undefined) ??
      (req.headers['X-Task-Hmac'] as unknown as string | undefined);

    let firmaValida = false;
    try {
      firmaValida = verifyHmacHeader(rawBody, headerValue, hmacKey);
    } catch {
      // `timingSafeEqual` lanza si los largos difieren — un header manipulado
      // no debe tumbar el worker, solo ser rechazado.
      firmaValida = false;
    }

    if (!firmaValida) {
      console.warn('[dte-worker] Petición rechazada: HMAC inválido o ausente.');
      return res.status(401).send('Invalid signature');
    }

    const texto = rawBody.toString('utf8');
    // Cloud Tasks puede entregar el cuerpo en base64 o como JSON directo.
    let payload: { tenantId?: string; invoiceId?: string; [key: string]: unknown };
    try {
      payload = JSON.parse(texto);
    } catch {
      try {
        payload = JSON.parse(Buffer.from(texto, 'base64').toString('utf8'));
      } catch {
        return res.status(400).send('Invalid payload');
      }
    }

    const { tenantId, invoiceId } = payload ?? {};
    if (!tenantId || !invoiceId) return res.status(400).send('Missing tenant or invoiceId');

    const result = await processInvoiceTask({ ...payload, tenantId, invoiceId });

    if (result.ok) {
      return res.status(200).send('Processed');
    }
    // Error permanente: se responde 200 para que Cloud Tasks NO reintente algo
    // que va a volver a fallar igual. El motivo ya quedó registrado en la
    // factura por `processInvoiceTask`.
    return res.status(200).send(`Permanent error (${result.reason ?? 'unknown'}) - ack`);
  } catch (err: unknown) {
    // Solo los errores transitorios llegan hasta acá: 500 hace que Cloud Tasks
    // reintente con backoff.
    console.error('[dte-worker] Error transitorio:', err);
    res.status(500).send('Worker error');
  }
});

export const handler = app;
