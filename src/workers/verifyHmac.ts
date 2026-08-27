import crypto from 'crypto';

const HMAC_ALGO = 'sha256';

/**
 * verifyHmacHeader
 * - Verifica que la petición provenga de una fuente que conoce la clave HMAC compartida.
 * - key: secret shared between enqueuer (Next.js) and worker (Secret Manager)
 */
export function verifyHmacHeader(rawBody: Buffer | string, headerValue: string | undefined, key: string): boolean {
  if (!headerValue) return false;
  const hmac = crypto.createHmac(HMAC_ALGO, key);
  const payload = typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody;
  hmac.update(payload);
  const digest = hmac.digest('base64');
  // Use constant-time compare
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(headerValue));
}

/**
 * helper to compute HMAC when creating task (used in Next.js createTask)
 */
export function computeHmacForPayload(payload: string | Buffer, key: string): string {
  const hmac = crypto.createHmac(HMAC_ALGO, key);
  hmac.update(typeof payload === 'string' ? Buffer.from(payload, 'utf8') : payload);
  return hmac.digest('base64');
}
