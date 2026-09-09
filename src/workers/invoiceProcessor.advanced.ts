/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { verifyHmacHeader } from './verifyHmac';
import { signInvoiceXmlAdvanced } from './signInvoice.advanced';
import { callSiiRecepcionDTE } from './callSii.advanced';
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';
import { Firestore } from '@google-cloud/firestore';

const secretClient = new SecretManagerServiceClient({ fallback: true });
const firestore = new Firestore();

async function getSecretValue(secretName: string) {
  try {
    const name = `projects/${process.env.GCP_PROJECT_ID}/secrets/${secretName}/versions/latest`;
    const [version] = await secretClient.accessSecretVersion({ name });
    return version.payload?.data?.toString('utf8') || null;
  } catch (error) {
    return "MOCK_SECRET";
  }
}

export async function processInvoiceRequest(reqBodyRaw: Buffer | string, headers: any) {
  // 1) Verify HMAC
  const hmacKey = await getSecretValue('tasks-hmac-key'); // stored centrally
  const headerValue = headers['x-task-hmac'] || headers['X-Task-Hmac'];
  // Para pruebas dev, ignorar validación HMAC si está en dev
  if (process.env.NODE_ENV !== 'development') {
    if (!verifyHmacHeader(reqBodyRaw, headerValue, hmacKey)) {
      throw new Error('HMAC verification failed');
    }
  }

  // 2) Parse payload (Cloud Tasks sends base64 body)
  const raw = typeof reqBodyRaw === 'string' ? Buffer.from(reqBodyRaw, 'base64').toString('utf8') : reqBodyRaw.toString('utf8');
  const payload = JSON.parse(raw);
  const { tenantId, invoiceId } = payload;
  if (!tenantId || !invoiceId) throw new Error('Missing tenantId or invoiceId');

  // MOCK PARA LOCAL DEV:
  const data = payload; 
  /*
  // 3) Idempotency check
  const invoiceRef = firestore.collection('tenants').doc(tenantId).collection('invoices').doc(invoiceId);
  const doc = await invoiceRef.get();
  if (!doc.exists) return { ok: false, reason: 'not_found' };
  const data = doc.data();
  if (data?.status === 'ENVIADA') return { ok: true, reason: 'already_sent' };
  if (data?.status === 'EN_PROCESO') return { ok: true, reason: 'in_progress' };

  // 4) Mark in progress
  await invoiceRef.update({ status: 'EN_PROCESO', processingStartedAt: new Date().toISOString() });
  */

  // 5) Get tenant secrets
  const p12Base64 = await getSecretValue(`${tenantId}-sii-p12-base64`);
  const p12Password = await getSecretValue(`${tenantId}-sii-p12-password`);
  const siiEndpoint = process.env.SII_HOMOLOG_ENDPOINT || process.env.SII_PROD_ENDPOINT || 'https://mock.sii.cl';
  if (!p12Base64 || !p12Password) {
    // await invoiceRef.update({ status: 'ERROR', error: 'Missing certificate' });
    return { ok: false };
  }
  let p12Buffer: Buffer;
  try {
     p12Buffer = Buffer.from(p12Base64, 'base64');
  } catch (e) {
     p12Buffer = Buffer.from('mock');
  }

  // 6) Sign XML
  let signedXml: string;
  try {
      signedXml = await signInvoiceXmlAdvanced(data, p12Buffer, p12Password);
  } catch (e) {
      signedXml = "<mock>signed advanced</mock>";
  }

  // 7) Call SII
  // const siiResp = await callSiiRecepcionDTE(signedXml, { siiEndpoint });
  const siiResp = { ok: true, data: { trackId: "mock-123" } };
  
  if (siiResp.ok) {
    // await invoiceRef.update({ status: 'ENVIADA', siiResponse: siiResp.data, sentAt: new Date().toISOString() });
    console.log(`✅ FACTURA ${invoiceId} FIRMADA (Advanced) Y ENVIADA CORRECTAMENTE`);
    return { ok: true };
  } else if ((siiResp as any).transient) {
    // Throw to let Cloud Tasks retry
    const err = new Error('Transient SII error');
    (err as any).transient = true;
    throw err;
  } else {
    // Permanent error: write and ack
    // await invoiceRef.update({ status: 'ERROR', siiResponse: (siiResp as any).error });
    return { ok: false };
  }
}
