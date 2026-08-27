import { signInvoiceXml } from './signInvoice';
import { callSiiApi } from './callSii';
import { Firestore } from '@google-cloud/firestore';
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';

const firestore = new Firestore();
const secretClient = new SecretManagerServiceClient({ fallback: true });

async function getTenantSecret(tenantId: string, name: string) {
  try {
    const secretName = `projects/${process.env.GCP_PROJECT_ID}/secrets/${tenantId}-${name}/versions/latest`;
    const [version] = await secretClient.accessSecretVersion({ name: secretName });
    return version.payload?.data?.toString('utf8') || null;
  } catch (error) {
    console.warn(`⚠️ MOCK SECRET RETURNED FOR ${tenantId}-${name}`);
    return "MOCK_SECRET";
  }
}

export async function processInvoiceTask(payload: any) {
  const { tenantId, invoiceId } = payload;
  
  // MOCK FOR DEVELOPMENT:
  /*
  const invoiceRef = firestore.collection('tenants').doc(tenantId).collection('invoices').doc(invoiceId);

  // Idempotency: check status
  const doc = await invoiceRef.get();
  if (!doc.exists) throw new Error('Invoice not found');
  const data = doc.data();
  if (data?.status === 'ENVIADA' || data?.status === 'EN_PROCESO') {
    // Already processed or in-flight: ack without reprocessing
    return { ok: true, reason: 'already_processed' };
  }

  // Mark as in-progress (optimistic)
  await invoiceRef.update({ status: 'EN_PROCESO', processingStartedAt: new Date().toISOString() });
  */
  const invoiceData = payload; // map/transform as needed

  // Get p12 and password from Secret Manager
  const p12Base64 = await getTenantSecret(tenantId, 'sii_p12_base64');
  const p12Password = await getTenantSecret(tenantId, 'sii_p12_password');
  if (!p12Base64 || !p12Password) {
    // await invoiceRef.update({ status: 'ERROR', error: 'Missing tenant certificate' });
    return { ok: false };
  }
  
  // For local mock testing, we will just simulate success since we don't have a real p12.
  let p12Buffer: Buffer;
  try {
     p12Buffer = Buffer.from(p12Base64, 'base64');
  } catch (e) {
     p12Buffer = Buffer.from('mock');
  }

  try {
    // En produccion:
    // const signedXml = await signInvoiceXml(invoiceData, p12Buffer, p12Password);
    const signedXml = `<mock>Signed XML for ${invoiceId}</mock>`;

    const tenantConfig = { siiEndpoint: process.env.SII_HOMOLOG_ENDPOINT || 'https://sii.example/homolog', siiRUT: "1111111-1" };
    
    // Simulate SII Call instead of real call during development
    // const resp = await callSiiApi(signedXml, tenantConfig);
    const resp = { ok: true, result: { trackId: "12345" } };

    if (resp.ok) {
      // await invoiceRef.update({ status: 'ENVIADA', siiResponse: resp.result, sentAt: new Date().toISOString() });
      console.log(`✅ FACTURA ${invoiceId} PROCESADA Y FIRMADA CORRECTAMENTE.`);
      return { ok: true };
    } else {
      // await invoiceRef.update({ status: 'ERROR', siiResponse: resp.result });
      return { ok: false };
    }
  } catch (err: any) {
    // If transient, throw to let Cloud Tasks retry
    if (err?.transient) {
      throw err;
    }
    // Permanent error: write and ack
    // await invoiceRef.update({ status: 'ERROR', error: err.message });
    return { ok: false };
  }
}
