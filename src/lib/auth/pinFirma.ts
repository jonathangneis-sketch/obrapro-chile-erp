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
 * salt propio por trabajador) y se guarda en `pin_firmas/{trabajadorId}`, una
 * colección que ningún navegador puede leer ni escribir. Verificar el PIN es
 * cosa exclusiva del servidor.
 *
 * Antes el hash y el salt vivían en la ficha `trabajadores/{id}`, que los
 * roles de nómina leen desde el navegador: con un PIN de 4 o 6 dígitos eso
 * permitía adivinarlo sin conexión. No hay migración masiva: cada PIN antiguo
 * se sigue reconociendo en la ficha y se traslada (borrándolo de ella) la
 * próxima vez que se verifica, se cambia o se desbloquea.
 */
import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";

const SCRYPT_KEYLEN = 64;

/**
 * ⚠ SEC-02 (oct-2026): el PIN aceptaba SOLO 4 dígitos — 10.000 combinaciones.
 * Con 5 intentos por ventana, un atacante average-forzable un PIN en ~3
 * semanas. Ahora se exigen **6 dígitos** para PIN NUEVOS.
 *
 * Para no dejar afuera a los trabajadores que ya tienen un PIN de 4 dígitos
 * (el formato histórico que este mismo módulo validó durante meses), la
 * verificación reconoce ambos formatos. Un acierto con 4 dígitos deja el
 * registro marcado (`debeCambiar`) y solo lo dan por bueno quienes lo piden con
 * `admitirPinCorto`: el marcaje de asistencia (no se puede frenar en obra) y el
 * cambio de PIN. Para firmar hay que cambiarlo antes por uno de 6.
 */
const PIN_NUEVO_REGEX = /^\d{6}$/;
/** Formato legado que sigue aceptándose SOLO para verificar, nunca para crear. */
const PIN_LEGADO_REGEX = /^\d{4}$/;

export const MENSAJE_PIN_CORTO =
  "Tu PIN tiene 4 números y ahora se exigen 6. Cámbialo en Más › Mi perfil y vuelve a firmar.";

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

const COLECCION_PIN = "pin_firmas";

/** Campos que guardaba la ficha antes de `pin_firmas`. */
const CAMPOS_LEGADOS = [
  "pinFirmaHash",
  "pinFirmaSalt",
  "pinFirmaConfiguradoEn",
  "pinIntentosFallidos",
  "pinBloqueadoHasta",
  "pinUltimoIntentoFallido",
] as const;

type Documento = Record<string, unknown> | undefined;

interface RegistroPin {
  hash: string;
  salt: string;
  configuradoEn: unknown;
  intentosFallidos: number;
  bloqueadoHasta: number;
  ultimoIntentoFallido: number | null;
  /** El último acierto fue con un PIN de 4 dígitos. */
  debeCambiar?: boolean;
}

const numero = (valor: unknown) => (typeof valor === "number" ? valor : 0);

/**
 * El PIN vigente de una ficha: manda `pin_firmas`; si aún no se ha trasladado,
 * los campos antiguos de la ficha. Un registro de otra organización no cuenta:
 * las fichas importadas usan el RUT como id y otra empresa puede reutilizarlo.
 */
function registroDe(ficha: Documento, guardado: Documento): RegistroPin | null {
  if (!ficha) return null;
  if (
    guardado &&
    (guardado.organizationId ?? null) === (ficha.organizationId ?? null) &&
    typeof guardado.hash === "string" &&
    typeof guardado.salt === "string"
  ) {
    return {
      hash: guardado.hash,
      salt: guardado.salt,
      configuradoEn: guardado.configuradoEn ?? null,
      intentosFallidos: numero(guardado.intentosFallidos),
      bloqueadoHasta: numero(guardado.bloqueadoHasta),
      ultimoIntentoFallido: (guardado.ultimoIntentoFallido as number | undefined) ?? null,
      ...(guardado.debeCambiar === true ? { debeCambiar: true } : {}),
    };
  }
  if (typeof ficha.pinFirmaHash === "string" && typeof ficha.pinFirmaSalt === "string") {
    return {
      hash: ficha.pinFirmaHash,
      salt: ficha.pinFirmaSalt,
      configuradoEn: ficha.pinFirmaConfiguradoEn ?? null,
      intentosFallidos: numero(ficha.pinIntentosFallidos),
      bloqueadoHasta: numero(ficha.pinBloqueadoHasta),
      ultimoIntentoFallido: (ficha.pinUltimoIntentoFallido as number | undefined) ?? null,
    };
  }
  return null;
}

function tieneCamposLegados(ficha: Documento): boolean {
  return !!ficha && CAMPOS_LEGADOS.some((campo) => ficha[campo] !== undefined);
}

function refsPin(trabajadorId: string) {
  const db = adminDb();
  return {
    ficha: db.collection("trabajadores").doc(trabajadorId),
    pin: db.collection(COLECCION_PIN).doc(trabajadorId),
  };
}

/** Guarda el registro y, si la ficha aún tiene los campos antiguos, los borra. */
function escribirRegistro(
  tx: FirebaseFirestore.Transaction,
  trabajadorId: string,
  ficha: Documento,
  registro: RegistroPin,
): void {
  const refs = refsPin(trabajadorId);
  tx.set(refs.pin, {
    ...registro,
    organizationId: ficha?.organizationId ?? null,
    trabajadorId,
  });
  if (tieneCamposLegados(ficha)) {
    tx.update(
      refs.ficha,
      Object.fromEntries(CAMPOS_LEGADOS.map((campo) => [campo, FieldValue.delete()])),
    );
  }
}

/**
 * ¿Tiene PIN configurado y hay que cambiarlo? `ficha` es la ficha ya leída y
 * validada por quien llama (pertenece a su sesión).
 */
export async function estadoPinFirma(
  trabajadorId: string,
  ficha: object,
): Promise<{ configurado: boolean; debeCambiar: boolean }> {
  const datos = ficha as Record<string, unknown>;
  if (typeof datos.pinFirmaHash === "string") return { configurado: true, debeCambiar: false };
  const guardado = (await refsPin(trabajadorId).pin.get()).data();
  const configurado =
    typeof guardado?.hash === "string" &&
    (guardado.organizationId ?? null) === (datos.organizationId ?? null);
  return { configurado, debeCambiar: configurado && guardado?.debeCambiar === true };
}

export async function tienePinFirma(trabajadorId: string, ficha: object): Promise<boolean> {
  return (await estadoPinFirma(trabajadorId, ficha)).configurado;
}

/** Fija un PIN nuevo. Los contadores de intentos se conservan. */
export async function guardarPinFirma(trabajadorId: string, pin: string): Promise<void> {
  const { hash, salt } = hashPin(pin);
  const refs = refsPin(trabajadorId);
  await adminDb().runTransaction(async (tx) => {
    const ficha = (await tx.get(refs.ficha)).data();
    const previo = registroDe(ficha, (await tx.get(refs.pin)).data());
    if (!ficha) throw new Error("Ficha de trabajador no encontrada.");
    escribirRegistro(tx, trabajadorId, ficha, {
      intentosFallidos: previo?.intentosFallidos ?? 0,
      bloqueadoHasta: previo?.bloqueadoHasta ?? 0,
      ultimoIntentoFallido: previo?.ultimoIntentoFallido ?? null,
      hash,
      salt,
      configuradoEn: FieldValue.serverTimestamp(),
    });
  });
}

/** Estado del contador de intentos, sin revelar el PIN ni su hash. */
export async function estadoBloqueoPin(
  trabajadorId: string,
  ficha: object,
): Promise<{ intentosFallidos: number; bloqueadoHasta: number }> {
  const datos = ficha as Record<string, unknown>;
  const registro = registroDe(datos, (await refsPin(trabajadorId).pin.get()).data());
  return {
    intentosFallidos: registro?.intentosFallidos ?? 0,
    bloqueadoHasta: registro?.bloqueadoHasta ?? 0,
  };
}

/** Deja en cero el contador y el bloqueo. No cambia el PIN. */
export async function limpiarBloqueoPin(trabajadorId: string): Promise<void> {
  const refs = refsPin(trabajadorId);
  await adminDb().runTransaction(async (tx) => {
    const ficha = (await tx.get(refs.ficha)).data();
    const registro = registroDe(ficha, (await tx.get(refs.pin)).data());
    if (!registro) return;
    escribirRegistro(tx, trabajadorId, ficha, {
      ...registro,
      intentosFallidos: 0,
      bloqueadoHasta: 0,
    });
  });
}

export type ResultadoVerificacionPin =
  | { ok: true }
  | {
      ok: false;
      status: 400 | 401 | 409 | 423 | 503;
      error: string;
      pinNoConfigurado?: boolean;
      pinBloqueado?: boolean;
      /** El PIN es correcto pero de 4 dígitos: hay que cambiarlo antes. */
      pinDebeCambiar?: boolean;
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
  opciones: { admitirPinCorto?: boolean } = {},
): Promise<ResultadoVerificacionPin> {
  // Leer, comparar y contar van dentro de UNA transacción: Firestore bloquea el
  // documento mientras dura, así que los intentos simultáneos se ejecutan uno
  // tras otro y cada uno ve el contador que dejó el anterior. Con lectura y
  // escritura separadas, 40 intentos en paralelo leían el mismo contador y
  // ninguno llegaba a bloquear (modelo de amenazas del 27-dic-2026).
  try {
    const refs = refsPin(trabajadorId);
    return await adminDb().runTransaction(
      async (tx): Promise<ResultadoVerificacionPin> => {
        // La hora se toma dentro de la transacción: si esperó turno o se
        // reintentó, el bloqueo se calcula con la hora real del intento.
        const ahora = Date.now();
        const ficha = (await tx.get(refs.ficha)).data();
        const registro = registroDe(ficha, (await tx.get(refs.pin)).data());

        if (!registro) {
          return {
            ok: false,
            status: 409,
            error:
              "Todavía no configuras tu PIN de Firma. Ve a tu Perfil para configurarlo.",
            pinNoConfigurado: true,
          };
        }

        // Un PIN todavía guardado en la ficha se traslada en este mismo paso,
        // sea cual sea el resultado.
        const legado = tieneCamposLegados(ficha);
        const guardar = (cambios: Partial<RegistroPin> = {}) =>
          escribirRegistro(tx, trabajadorId, ficha, { ...registro, ...cambios });

        // ── Bloqueo vigente ──────────────────────────────────────────────────
        // Se usa una VENTANA TEMPORAL (`bloqueadoHasta`) en vez de una
        // bandera permanente: un bloqueo sin vencimiento sería un vector de
        // denegación de servicio — cualquiera podría dejar a un trabajador sin
        // poder firmar sus liquidaciones hasta que RR.HH. lo notara.
        const bloqueadoHasta = registro.bloqueadoHasta;
        if (bloqueadoHasta > ahora) {
          if (legado) guardar();
          return {
            ok: false,
            status: 423,
            error:
              "Tu PIN está bloqueado temporalmente por intentos fallidos. Espera unos minutos e intenta de nuevo.",
            pinBloqueado: true,
            minutosParaDesbloquear: minutosRestantes(bloqueadoHasta, ahora),
          };
        }

        if (!pinTieneFormatoValido(pinIngresado)) {
          return { ok: false, status: 400, error: "PIN inválido." };
        }

        if (!coincide(pinIngresado, registro.hash, registro.salt)) {
          // ── Contar el intento fallido de verdad ─────────────────────────────
          // Si hubo un bloqueo y ya venció, el conteo parte de cero. Además se
          // limpia `bloqueadoHasta`: sin eso, cada fallo posterior volvía a
          // ver «bloqueo vencido» y reiniciaba el contador en 1 para siempre.
          const base = bloqueadoHasta > 0 ? 0 : registro.intentosFallidos;
          const intentos = base + 1;
          const debeBloquear = intentos >= MAX_INTENTOS_PIN;

          guardar({
            intentosFallidos: debeBloquear ? 0 : intentos,
            bloqueadoHasta: debeBloquear ? ahora + BLOQUEO_PIN_MS : 0,
            ultimoIntentoFallido: ahora,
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
        const corto = PIN_LEGADO_REGEX.test(pinIngresado);
        const porMarcar = corto && !registro.debeCambiar;
        if (legado || porMarcar || registro.intentosFallidos || bloqueadoHasta > 0) {
          guardar({ intentosFallidos: 0, bloqueadoHasta: 0, ...(corto ? { debeCambiar: true } : {}) });
        }

        if (corto && !opciones.admitirPinCorto) {
          return { ok: false, status: 409, error: MENSAJE_PIN_CORTO, pinDebeCambiar: true };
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
