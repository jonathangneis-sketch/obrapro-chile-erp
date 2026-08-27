/**
 * POST /api/portal/perfil/pin
 *
 * Configura o cambia el PIN de Firma Electrónica del trabajador autenticado.
 *
 * Reemplaza el flujo anterior (`perfil/page.tsx`), que solo hacía
 * `localStorage.setItem("obrapro_user_pin", pin)` tras un `setTimeout` que
 * simulaba la llamada — el PIN nunca llegaba al servidor y nunca se
 * verificaba de verdad al firmar. Acá se hashea con `scrypt` (salt propio) y
 * se guarda en el documento del trabajador, en campos que
 * `GET /api/portal/perfil` nunca expone al cliente.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { hashPin, pinTieneFormatoValido } from "@/lib/auth/pinFirma";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

// Configurar/cambiar el PIN es sensible pero infrecuente — un límite bajo
// alcanza para el uso real y frena a alguien probando PINs de otra cuenta
// comprometida.
const LIMITE_CAMBIO_PIN = { maxRequests: 5, windowMs: 60_000 };

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const limite = await checkRateLimit(`set-pin-firma:${sesion.uid}`, LIMITE_CAMBIO_PIN);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiados intentos seguidos. Espera un minuto." }, { status: 429 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const pin = body?.pin;

    if (!pinTieneFormatoValido(pin)) {
      return NextResponse.json({ error: "El PIN debe tener exactamente 4 dígitos." }, { status: 400 });
    }

    const { hash, salt } = hashPin(pin);

    await adminDb().collection("trabajadores").doc(sesion.trabajadorId).update({
      pinFirmaHash: hash,
      pinFirmaSalt: salt,
      pinFirmaConfiguradoEn: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/portal/perfil/pin POST] Error:", error);
    return NextResponse.json({ error: "No se pudo guardar el PIN." }, { status: 500 });
  }
}
