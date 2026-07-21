/**
 * OBRAPRO CHILE — Security Layer: Input Sanitization
 * Previene XSS, inyección de scripts y NoSQL injection (Firestore).
 */

// ── Patrón de caracteres peligrosos ──────────────────────────────────────────
const SCRIPT_PATTERN = /<script[\s\S]*?>[\s\S]*?<\/script>/gi;
const HTML_TAG_PATTERN = /<[^>]+>/g;
const JS_PROTO_PATTERN = /javascript\s*:/gi;
const EVENT_PATTERN = /\bon\w+\s*=/gi;
const SQL_PATTERN =
  /('|--|;|\/\*|\*\/|xp_|exec\s|union\s|select\s|insert\s|update\s|delete\s|drop\s|alter\s|create\s)/gi;
const NULL_BYTE = /\x00/g;

/**
 * Sanitiza un string de entrada del usuario.
 * Elimina HTML, scripts, eventos inline y null bytes.
 */
export function sanitizeString(input: unknown, maxLength = 500): string {
  if (typeof input !== "string") return "";
  return input
    .slice(0, maxLength)
    .replace(NULL_BYTE, "")
    .replace(SCRIPT_PATTERN, "")
    .replace(HTML_TAG_PATTERN, "")
    .replace(JS_PROTO_PATTERN, "")
    .replace(EVENT_PATTERN, "")
    .trim();
}

/**
 * Sanitiza un RUT chileno. Solo permite dígitos, K, puntos y guión.
 */
export function sanitizeRUT(rut: unknown): string {
  if (typeof rut !== "string") return "";
  return rut.replace(/[^0-9kK.\-]/g, "").slice(0, 12);
}

/**
 * Sanitiza un número de teléfono.
 */
export function sanitizePhone(phone: unknown): string {
  if (typeof phone !== "string") return "";
  return phone.replace(/[^0-9+\s\-()]/g, "").slice(0, 20);
}

/**
 * Sanitiza un email (formato básico).
 */
export function sanitizeEmail(email: unknown): string {
  if (typeof email !== "string") return "";
  const cleaned = email.replace(/[^a-zA-Z0-9@._+\-]/g, "").slice(0, 254);
  // Validación básica de formato
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleaned) ? cleaned : "";
}

/**
 * Sanitiza un número (devuelve 0 si no es válido).
 */
export function sanitizeNumber(
  value: unknown,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
): number {
  const n = Number(value);
  if (isNaN(n) || !isFinite(n)) return min;
  return Math.min(Math.max(n, min), max);
}

/**
 * Sanitiza un valor para queries de Firestore.
 * Previene patrones que podrían usarse para acceder a datos de otras organizaciones.
 */
export function sanitizeFirestoreValue(
  value: unknown,
  maxLength = 200,
): string {
  if (typeof value !== "string") return "";
  return value
    .replace(NULL_BYTE, "")
    .replace(/[\\<>{}|^~[\]`]/g, "")
    .replace(SQL_PATTERN, "")
    .slice(0, maxLength)
    .trim();
}

/**
 * Sanitiza un organizationId (solo alfanumérico y guiones).
 */
export function sanitizeOrgId(id: unknown): string {
  if (typeof id !== "string") return "";
  return id.replace(/[^a-zA-Z0-9\-_]/g, "").slice(0, 64);
}

/**
 * Sanitiza un objeto completo de forma recursiva (profundidad máxima 3).
 */
export function sanitizeObject<T extends Record<string, unknown>>(
  obj: unknown,
  depth = 0,
): Partial<T> {
  if (!obj || typeof obj !== "object" || depth > 3) return {} as Partial<T>;
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const safeKey = sanitizeString(key, 100);
    if (!safeKey) continue;
    if (typeof value === "string") {
      result[safeKey] = sanitizeString(value);
    } else if (typeof value === "number") {
      result[safeKey] = sanitizeNumber(value);
    } else if (typeof value === "boolean") {
      result[safeKey] = value;
    } else if (typeof value === "object" && value !== null) {
      result[safeKey] = sanitizeObject(value, depth + 1);
    }
  }
  return result as Partial<T>;
}

/**
 * Valida que un string solo contenga caracteres seguros para un ID de documento Firestore.
 */
export function isValidDocId(id: unknown): boolean {
  if (typeof id !== "string") return false;
  if (id.length === 0 || id.length > 1500) return false;
  if (id === "." || id === "..") return false;
  return !/[/\x00]/.test(id);
}
