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

/**
 * ⚠ SEC-02 (oct-2026): el PIN aceptaba SOLO 4 dígitos — 10.000 combinaciones.
 * Con 5 intentos por ventana, un atacante average-forzable un PIN en ~3
 * semanas. Ahora se exigen **6 dígitos** para PIN NUEVOS.
 *
 * Para no dejar afuera a los trabajadores que ya tienen un PIN de 4 dígitos
 * (el formato histórico que este mismo módulo validó durante meses), la
 * verificación acepta ambos formatos; solo la creación exige 6.
 */
const PIN_NUEVO_REGEX = /^\d{6}$/;
/** Formato legado que sigue aceptándose SOLO para verificar, nunca para crear. */
const PIN_LEGADO_REGEX = /^\d{4}$/;

/** Intentos fallidos antes de bloquear el PIN. */
export const MAX_INTENTOS_PIN = 5;
/** Duración del bloqueo. Ventana temporal, no permanente: ver nota de abajo. */
export const BLOQUEO_PIN_MS = 15 * 60 * 1000;

/**
 * Valida el formato de un PIN NUEVO (6 dígitos).
 * Usar en los flujos de configuración; NO en verificación.
 */
export function pinNuevoTieneFormatoValido(pin: unknown): pin is string {
  return typeof pin === "string" && PIN_NUEVO_REGEX.test(pin);
}

/**
 * Valida el formato de un pin al verificarlo: 6 dígitos (actual) o 4 (legado).
 *
 * `pinTieneFormatoValido` es el nombre histórico y lo siguen importando las
 * rutas `firmar`; se conserva por compatibilidad.
 */
export function pinTieneFormatoValido(pin: unknown): pin is string {
  return (
    typeof pin === "string" &&
    (PIN_NUEVO_REGEX.test(pin) || PIN_LEGADO_REGEX.test(pin))
  );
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
      status: 400 | 401 | 409 | 423 | 503;
      error: string;
      pinNoConfigurado?: boolean;
      pinBloqueado?: boolean;
      /** Intentos restantes antes del bloqueo — para que la UI pueda avisar. */
      intentosRestantes?: number;
      /** Minutos que faltan para que se levante el bloqueo. */
      minutosParaDesbloquear?: number;
    };

function minutosRestantes(hasta: number, ahora: number): number {
  return Math.max(1, Math.ceil((hasta - ahora) / 60_000));
}

/**
 * Verifica el PIN de firma de un trabajador contra lo guardado en Firestore.
 *
 * Se usa desde cada ruta `firmar` (liquidaciones, contratos, finiquitos) y
 * desde el marcaje de asistencia por QR — antes de registrar cualquier firma,
 * el PIN tiene que calzar de verdad.
 *
 * ⚠ SEC-02 (oct-2026): antes `pinBloqueado` se LEÍA pero nunca se ESCRIBÍA
 * (0 escrituras en todo el repo), así que el bloqueo por intentos no existía:
 * un PIN de 4 dígitos se podía forzar indefinidamente. Ahora los intentos se
 * cuentan de verdad y el bloqueo se levanta solo.
 */
export async function verificarPinFirma(
  trabajadorId: string,
  pinIngresado: unknown,
): Promise<ResultadoVerificacionPin> {
  // Leer, comparar y contar van dentro de UNA transacción: Firestore bloquea el
  // documento mientras dura, así que los intentos simultáneos se ejecutan uno
  // tras otro y cada uno ve el contador que dejó el anterior. Con lectura y
  // escritura separadas, 40 intentos en paralelo leían el mismo contador y
  // ninguno llegaba a bloquear (modelo de amenazas del 27-dic-2026).
  try {
    const ref = adminDb().collection("trabajadores").doc(trabajadorId);
    return await adminDb().runTransaction(
      async (tx): Promise<ResultadoVerificacionPin> => {
        // La hora se toma dentro de la transacción: si esperó turno o se
        // reintentó, el bloqueo se calcula con la hora real del intento.
        const ahora = Date.now();
        const snap = await tx.get(ref);
        const data = snap.data();

        // ── Bloqueo vigente ──────────────────────────────────────────────────
        // Se usa una VENTANA TEMPORAL (`pinBloqueadoHasta`) en vez de una
        // bandera permanente: un bloqueo sin vencimiento sería un vector de
        // denegación de servicio — cualquiera podría dejar a un trabajador sin
        // poder firmar sus liquidaciones hasta que RR.HH. lo notara.
        const bloqueadoHasta = (data?.pinBloqueadoHasta as number | undefined) ?? 0;
        if (bloqueadoHasta > ahora) {
          return {
            ok: false,
            status: 423,
            error:
              "Tu PIN está bloqueado temporalmente por intentos fallidos. Espera unos minutos e intenta de nuevo.",
            pinBloqueado: true,
            minutosParaDesbloquear: minutosRestantes(bloqueadoHasta, ahora),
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

        if (!pinTieneFormatoValido(pinIngresado)) {
          return { ok: false, status: 400, error: "PIN inválido." };
        }

        if (!coincide(pinIngresado, hash, salt)) {
          // ── Contar el intento fallido de verdad ─────────────────────────────
          const previos = (data?.pinIntentosFallidos as number | undefined) ?? 0;
          // Si hubo un bloqueo y ya venció, el conteo parte de cero. Además se
          // limpia `pinBloqueadoHasta`: sin eso, cada fallo posterior volvía a
          // ver «bloqueo vencido» y reiniciaba el contador en 1 para siempre.
          const base = bloqueadoHasta > 0 ? 0 : previos;
          const intentos = base + 1;
          const debeBloquear = intentos >= MAX_INTENTOS_PIN;

          tx.update(ref, {
            pinIntentosFallidos: debeBloquear ? 0 : intentos,
            pinBloqueadoHasta: debeBloquear ? ahora + BLOQUEO_PIN_MS : 0,
            pinUltimoIntentoFallido: ahora,
          });

          if (debeBloquear) {
            return {
              ok: false,
              status: 423,
              error:
                "Demasiados intentos incorrectos. Tu PIN quedó bloqueado por 15 minutos.",
              pinBloqueado: true,
              minutosParaDesbloquear: Math.ceil(BLOQUEO_PIN_MS / 60_000),
            };
          }

          return {
            ok: false,
            status: 401,
            error: "PIN incorrecto.",
            intentosRestantes: MAX_INTENTOS_PIN - intentos,
          };
        }

        // ── Acierto: limpiar el contador y cualquier bloqueo vencido ─────────
        if ((data?.pinIntentosFallidos as number | undefined) || bloqueadoHasta > 0) {
          tx.update(ref, { pinIntentosFallidos: 0, pinBloqueadoHasta: 0 });
        }

        return { ok: true };
      },
    );
  } catch (e) {
    // Fail-closed: si no se puede leer la ficha o registrar el intento, NO se
    // entrega el marcaje ni la firma. Un límite que se salta por un error de
    // lectura o escritura no es un límite.
    console.error("[pinFirma] No se pudo verificar el PIN:", e);
    return {
      ok: false,
      status: 503,
      error:
        "No pudimos verificar tu PIN en este momento. Intenta de nuevo en unos segundos.",
    };
  }
}
