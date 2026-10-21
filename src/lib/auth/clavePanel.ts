/**
 * Política de contraseñas del PANEL DE EMPRESAS (staff del ERP).
 *
 * Módulo PURO (sin Firebase) para poder usarlo en la pantalla (`/login`),
 * en el futuro cambio de clave y en el servidor con la misma respuesta.
 *
 * ── Por qué existe ────────────────────────────────────────────────────────────
 * Antes la política vivía suelta dentro de `src/app/(auth)/login/page.tsx`
 * (`PASSWORD_MIN_LENGTH = 8` + una mayúscula + un número) y NO existía en el
 * servidor. Subir el mínimo a 10 (Parte C del endurecimiento) y dejarlo en un
 * solo lugar evita el defecto clásico: la pantalla valida una cosa y el
 * backend acepta otra, así que la regla real es la más laxa de las dos.
 *
 * NO se usa para el Portal del Trabajador: ese tiene su propia política en
 * `src/lib/portal/clave.ts` (mínimo 8, porque la clave se dicta y se escribe en
 * un celular al sol). Son amenazas distintas y umbrales distintos, a propósito.
 */

export const LARGO_MINIMO_CLAVE_PANEL = 10;
export const LARGO_MAXIMO_CLAVE_PANEL = 72;

/** Contraseñas obvias que se rechazan aunque cumplan longitud y composición. */
const CLAVES_OBVIAS = new Set([
  "1234567890",
  "12345678901",
  "123456789a",
  "qwerty12345",
  "password123",
  "password1234",
  "administrador1",
  "administrator1",
  "obrapro2026",
  "constructora",
  "chile2026",
]);

/** Normaliza para comparar sin puntos, guiones ni mayúsculas. */
function normalizar(valor: string): string {
  return valor.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export type ValidacionClavePanel = { ok: true } | { ok: false; error: string };

/**
 * Valida una contraseña NUEVA del panel.
 *
 * Reglas (Parte C, punto 5): mínimo 10 caracteres, con letra y número; se
 * rechazan las obvias y las de un solo carácter repetido. La política gestionada
 * de Firebase Auth (consola) es un cinturón adicional, no un sustituto: eso va
 * en "Acciones del usuario".
 */
export function validarClavePanel(
  nueva: unknown,
  contexto?: { email?: string | null; rut?: string | null },
): ValidacionClavePanel {
  if (typeof nueva !== "string" || nueva.length === 0) {
    return { ok: false, error: "Escribe tu contraseña." };
  }
  if (nueva.length < LARGO_MINIMO_CLAVE_PANEL) {
    return {
      ok: false,
      error: `La contraseña debe tener al menos ${LARGO_MINIMO_CLAVE_PANEL} caracteres.`,
    };
  }
  if (nueva.length > LARGO_MAXIMO_CLAVE_PANEL) {
    return {
      ok: false,
      error: `La contraseña no puede tener más de ${LARGO_MAXIMO_CLAVE_PANEL} caracteres.`,
    };
  }
  if (!/[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/.test(nueva) || !/\d/.test(nueva)) {
    return {
      ok: false,
      error: "La contraseña debe incluir al menos una letra y un número.",
    };
  }

  const limpia = normalizar(nueva);
  if (limpia.length < LARGO_MINIMO_CLAVE_PANEL) {
    return {
      ok: false,
      error: "La contraseña debe incluir al menos una letra y un número.",
    };
  }
  if (CLAVES_OBVIAS.has(limpia)) {
    return {
      ok: false,
      error: "Esa contraseña es demasiado fácil de adivinar. Elige otra.",
    };
  }
  if (/^(.)\1+$/.test(limpia)) {
    return {
      ok: false,
      error: "La contraseña no puede ser el mismo carácter repetido.",
    };
  }

  // No permitir que la clave contenga la parte local del correo (el nombre de
  // la persona): es lo primero que probaría cualquiera que conozca su cuenta.
  const local = (contexto?.email ?? "").split("@")[0]?.toLowerCase() ?? "";
  if (local.length >= 4 && limpia.includes(normalizar(local))) {
    return {
      ok: false,
      error: "La contraseña no puede contener tu correo.",
    };
  }

  // Ni el RUT de la empresa, si se conoce.
  const rutLimpio = (contexto?.rut ?? "")
    .replace(/[^0-9kK]/g, "")
    .toLowerCase();
  if (
    rutLimpio.length >= 6 &&
    (rutLimpio.startsWith(limpia) || limpia.startsWith(rutLimpio))
  ) {
    return {
      ok: false,
      error: "No uses el RUT como contraseña.",
    };
  }

  return { ok: true };
}
