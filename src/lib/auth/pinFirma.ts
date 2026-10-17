/**
 * OBRAPRO CHILE — PIN de Firma Electrónica (server-only).
 *
 * Hasta ahora el "PIN de Firma" del Portal del Trabajador (usado para firmar
 * liquidaciones, contratos y finiquitos desde Remuneraciones/Documentos) era
 * enteramente de mentira: `perfil/page.tsx` lo guardaba solo en
 * `localStorage.setItem("obrapro_user_pin", pin)` con un comentario literal
 * "Simular guardado en API", y al firmar se comparaba `pin === userPin` en el
 * propio navegador — nunca llegaba al servidor. Cualquiera con las
 * herramientas de desarrollador podía leer o escribir ese valor y firmar sin
 * conocer el PIN real.
 *
 * Este módulo es la verificación real: el PIN se hashea con `scrypt` (con
 * salt propio por trabajador) y se guarda en el propio documento de
 * `trabajadores`, en campos que `GET /api/portal/perfil` nunca devuelve al
 * cliente. Verificar el PIN es cosa exclusiva del servidor.
 */
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { adminDb } from "@/lib/firebaseAdmin";

const SCRYPT_KEYLEN = 64;
const PIN_REGEX = /^\d{4}$/;

export function pinTieneFormatoValido(pin: unknown): pin is string {
  return typeof pin === "string" && PIN_REGEX.test(pin);
}

export function hashPin(pin: string): { hash: string; salt: string } {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, SCRYPT_KEYLEN).toString("hex");
  return { hash, salt };
}

function coincide(pin: string, hash: string, salt: string): boolean {
  try {
    const calculado = scryptSync(pin, salt, SCRYPT_KEYLEN);
    const esperado = Buffer.from(hash, "hex");
    // timingSafeEqual exige buffers del mismo largo — si el hash guardado
    // está corrupto o cambió de formato, esto es "no coincide", no un 500.
    if (calculado.length !== esperado.length) return false;
    return timingSafeEqual(calculado, esperado);
  } catch {
    return false;
  }
}

export type ResultadoVerificacionPin =
  | { ok: true }
  | {
      ok: false;
      status: 400 | 401 | 409 | 423;
      error: string;
      pinNoConfigurado?: boolean;
      pinBloqueado?: boolean;
    };

/**
 * Verifica el PIN de firma de un trabajador contra lo guardado en Firestore.
 *
 * Se usa desde cada ruta `firmar` (liquidaciones, contratos, finiquitos) —
 * antes de registrar cualquier firma, el PIN tiene que calzar de verdad.
 */
export async function verificarPinFirma(
  trabajadorId: string,
  pinIngresado: unknown,
): Promise<ResultadoVerificacionPin> {
  if (!pinTieneFormatoValido(pinIngresado)) {
    return { ok: false, status: 400, error: "PIN inválido." };
  }

  const snap = await adminDb()
    .collection("trabajadores")
    .doc(trabajadorId)
    .get();
  const data = snap.data();

  if (data?.pinBloqueado) {
    return {
      ok: false,
      status: 423,
      error:
        "Tu PIN está bloqueado por seguridad. Contacta a RR.HH. o a tu jefatura de obra para restablecerlo.",
      pinBloqueado: true,
    };
  }

  const hash = data?.pinFirmaHash as string | undefined;
  const salt = data?.pinFirmaSalt as string | undefined;

  if (!hash || !salt) {
    return {
      ok: false,
      status: 409,
      error:
        "Todavía no configuras tu PIN de Firma. Ve a tu Perfil para configurarlo.",
      pinNoConfigurado: true,
    };
  }

  if (!coincide(pinIngresado, hash, salt)) {
    return { ok: false, status: 401, error: "PIN incorrecto." };
  }

  return { ok: true };
}
