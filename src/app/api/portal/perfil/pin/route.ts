/**
 * POST /api/portal/perfil/pin
 *
 * Configura o cambia el PIN de firma del trabajador autenticado. Con el PIN
 * firma documentos con una firma electrónica SIMPLE (Ley 19.799).
 *
 * Reemplaza el flujo anterior (`perfil/page.tsx`), que solo hacía
 * `localStorage.setItem("obrapro_user_pin", pin)` tras un `setTimeout` que
 * simulaba la llamada — el PIN nunca llegaba al servidor y nunca se
 * verificaba de verdad al firmar. Acá se hashea con `scrypt` (salt propio) y
 * se guarda en el documento del trabajador, en campos que
 * `GET /api/portal/perfil` nunca expone al cliente.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import {
  hashPin,
  pinNuevoTieneFormatoValido,
  verificarPinFirma,
} from "@/lib/auth/pinFirma";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { json } from "@/lib/portal/perfil/respuesta";

export const runtime = "nodejs";

// Configurar/cambiar el PIN es sensible pero infrecuente — un límite bajo
// alcanza para el uso real y frena a alguien probando PINs de otra cuenta
// comprometida.
const LIMITE_CAMBIO_PIN = { maxRequests: 5, windowMs: 60_000 };

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(
    `set-pin-firma:${sesion.uid}`,
    LIMITE_CAMBIO_PIN,
  );
  if (!limite.allowed) {
    return json(
      { error: "Demasiados intentos seguidos. Espera un minuto." },
      429,
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const pin = body?.pin;

    // SEC-02: un PIN nuevo exige 6 dígitos. Los de 4 dígitos ya configurados
    // siguen verificándose (verificarPinFirma) para no dejar afuera a quien ya
    // lo usó, pero ya no se pueden crear nuevos de 4.
    if (!pinNuevoTieneFormatoValido(pin)) {
      return json({ error: "El PIN debe tener exactamente 6 dígitos." }, 400);
    }

    // Cambiar un PIN que ya existe exige el PIN actual: sin esto, quien tome un
    // celular con la sesión abierta podría fijar su propio PIN y firmar por el
    // trabajador. La primera vez (no hay PIN) no se pide.
    const ref = adminDb().collection("trabajadores").doc(sesion.trabajadorId);
    const actual = (await ref.get()).data();
    if (actual?.pinFirmaHash) {
      const verificacion = await verificarPinFirma(
        sesion.trabajadorId,
        body?.pinActual,
      );
      if (!verificacion.ok) {
        // Un PIN bloqueado por intentos (423) se informa como tal: antes
        // decía "no coincide" y el trabajador seguía probando sin saber que
        // estaba bloqueado.
        if (verificacion.status === 423) {
          return json(
            { error: verificacion.error, requierePinActual: true },
            423,
          );
        }
        // Si no se pudo verificar (503), no se acusa al trabajador de haber
        // escrito mal su PIN: se informa la falla para que reintente.
        if (verificacion.status === 503) {
          return json({ error: verificacion.error }, 503);
        }
        const mensaje =
          verificacion.status === 400
            ? "Para cambiar tu PIN, ingresa primero tu PIN actual."
            : "Tu PIN actual no coincide.";
        return json(
          { error: mensaje, requierePinActual: true },
          verificacion.status === 400 ? 400 : 401,
        );
      }
    }

    const { hash, salt } = hashPin(pin);

    await ref.update({
      pinFirmaHash: hash,
      pinFirmaSalt: salt,
      pinFirmaConfiguradoEn: FieldValue.serverTimestamp(),
    });

    return json({ ok: true });
  } catch (error) {
    console.error("[api/portal/perfil/pin POST] Error:", error);
    return json({ error: "No se pudo guardar el PIN." }, 500);
  }
}
