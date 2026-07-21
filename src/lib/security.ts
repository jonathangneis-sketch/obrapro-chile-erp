/**
 * ─────────────────────────────────────────────────────────────────
 *  ObraPro Chile — Security Utilities
 *  Sanitización XSS, validación de inputs y helpers de seguridad.
 * ─────────────────────────────────────────────────────────────────
 */

// ── XSS Sanitization ────────────────────────────────────────────────────────

/**
 * Sanitiza un string eliminando HTML/JS potencialmente malicioso.
 * Usa DOMPurify en el cliente. En el servidor, hace un escape básico.
 *
 * @param dirty - El string potencialmente inseguro.
 * @returns El string limpio, seguro para insertar en el DOM.
 */
export function sanitize(dirty: string): string {
  if (typeof window === "undefined") {
    // Server-side: escape básico de HTML entities
    return dirty
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#x27;");
  }

  // Client-side: DOMPurify (instalado como isomorphic-dompurify)
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const DOMPurify = require("isomorphic-dompurify");
    return DOMPurify.sanitize(dirty, {
      ALLOWED_TAGS: [], // Solo texto plano — sin HTML en inputs del LOD
      ALLOWED_ATTR: [],
    });
  } catch {
    // Fallback si DOMPurify no cargó
    return dirty.replace(/<[^>]*>/g, "");
  }
}

// ── Input Validation ────────────────────────────────────────────────────────

/**
 * Valida que un string no esté vacío y no supere un largo máximo.
 */
export function validateRequired(val: string, maxLen = 2000): boolean {
  return (
    typeof val === "string" && val.trim().length > 0 && val.length <= maxLen
  );
}

/**
 * Valida formato de RUT chileno. Ej: 12.345.678-9 o 12345678-9
 */
export function validateRUT(rut: string): boolean {
  const clean = rut.replace(/\./g, "").replace(/-/g, "").toUpperCase();
  if (!/^\d{7,8}[0-9K]$/.test(clean)) return false;

  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  let sum = 0;
  let multiplier = 2;

  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }

  const expected = 11 - (sum % 11);
  const dvCalc =
    expected === 11 ? "0" : expected === 10 ? "K" : String(expected);
  return dvCalc === dv;
}

/**
 * Formatea un RUT chileno con puntos y guión.
 */
export function formatRUT(rut: string): string {
  const clean = rut.replace(/\./g, "").replace(/-/g, "").toUpperCase();
  if (clean.length < 2) return rut;
  const body = clean.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${body}-${clean.slice(-1)}`;
}

/**
 * Valida que un email tenga formato válido.
 */
export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// ── Safe Object Sanitization ─────────────────────────────────────────────────

/**
 * Sanitiza todos los campos string de un objeto plano.
 * Útil para limpiar formularios completos antes de guardar en Firestore.
 */
export function sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
  const result = { ...obj };
  for (const key in result) {
    if (typeof result[key] === "string") {
      (result as Record<string, unknown>)[key] = sanitize(
        result[key] as string,
      );
    }
  }
  return result;
}

// ── Payload Size Guard ───────────────────────────────────────────────────────

/**
 * Verifica que un objeto no supere un tamaño estimado en bytes.
 * Previene payloads gigantes que abusen de Firestore.
 *
 * @param obj - El objeto a verificar.
 * @param maxBytes - Tamaño máximo permitido (default: 50KB).
 */
export function checkPayloadSize(obj: unknown, maxBytes = 50_000): boolean {
  const size = new Blob([JSON.stringify(obj)]).size;
  return size <= maxBytes;
}

// ── URL Safety ───────────────────────────────────────────────────────────────

/**
 * Verifica que una URL sea segura (solo http/https).
 * Previene ataques javascript: en atributos href/src.
 */
export function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}
