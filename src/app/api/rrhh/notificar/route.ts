import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";

/**
 * POST /api/rrhh/notificar — notificación masiva de liquidaciones.
 *
 * ⚠️ NO IMPLEMENTADO. Devuelve 501 a propósito.
 *
 * ── Qué era antes (corregido 2026-08-13) ────────────────────────────────────
 * Este endpoint tenía TRES defectos simultáneos, y ninguno era visible desde
 * fuera porque respondía `200 OK`:
 *
 * 1. SIN AUTENTICACIÓN. Era un POST público: cualquiera en internet podía
 *    invocarlo sin token, sin sesión y sin pertenecer a ninguna organización.
 *
 * 2. MENTÍA. No enviaba ningún correo. Hacía `console.log` de una simulación
 *    y respondía `"Se notificó exitosamente a N trabajadores"`. Quien lo usara
 *    quedaba convencido de que sus trabajadores fueron notificados de que su
 *    liquidación estaba disponible. No lo fueron.
 *
 * 3. FILTRABA DATOS PERSONALES A LOS LOGS. Escribía nombre y RUT de cada
 *    trabajador del body en la salida del servidor. Un endpoint público que
 *    vuelca PII a los logs es un problema de cumplimiento (Ley 19.628), no
 *    solo de higiene.
 *
 * Verificado el 2026-08-13: no tiene ningún consumidor en el código
 * (`grep -rn "rrhh/notificar" src/` → 0 resultados fuera de este archivo).
 *
 * ── Para implementarlo de verdad ────────────────────────────────────────────
 * Resend YA está cableado y funcionando en el proyecto — ver
 * `src/lib/services/email/invitacion.ts` y `api/auth/reset-password/route.ts`.
 * Falta definir plantilla, remitente verificado y límite de envío. Mientras eso
 * no exista, es preferible un 501 explícito que un 200 falso: el 501 se nota y
 * se arregla; el 200 falso se descubre cuando un trabajador reclama que nunca
 * le avisaron.
 *
 * Se conserva la autenticación aunque hoy no haga nada, para que cuando se
 * implemente el envío la ruta no nazca abierta.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : undefined;

  if (!idToken) {
    return NextResponse.json(
      { success: false, error: "Token de sesión requerido" },
      { status: 401 },
    );
  }

  try {
    await adminAuth().verifyIdToken(idToken);
  } catch {
    return NextResponse.json(
      { success: false, error: "Token inválido" },
      { status: 401 },
    );
  }

  return NextResponse.json(
    {
      success: false,
      error:
        "La notificación masiva de liquidaciones aún no está implementada. " +
        "No se envió ningún correo.",
    },
    { status: 501 },
  );
}
