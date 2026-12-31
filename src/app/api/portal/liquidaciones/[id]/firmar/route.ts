/**
 * POST /api/portal/liquidaciones/[id]/firmar
 *
 * Registra el "recibí conforme" del trabajador (firma electrónica simple:
 * identidad autenticada + fecha + IP, Ley 19.799).
 *
 * La fecha y la IP las pone el SERVIDOR, nunca el cliente. Antes este flujo
 * vivía en `/portal/page.tsx` y "firmaba" con una IP escrita a mano en el
 * front (`const mockIp = "192.168.1.104"`) y un `setTimeout`, sin persistir
 * nada: una firma cuyo dato lo elige el firmante no es evidencia de nada.
 *
 * Solo se puede firmar una liquidación EMITIDA: firmar un borrador dejaría al
 * trabajador conforme con cifras que RRHH todavía puede cambiar.
 *
 * Exige además el PIN de Firma Electrónica del trabajador (ver
 * `@/lib/auth/pinFirma`), verificado server-side contra el hash guardado en
 * su ficha — nunca comparado en el cliente contra un valor de `localStorage`
 * como ocurría antes.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { verificarPinFirma } from "@/lib/auth/pinFirma";

export const runtime = "nodejs";

const LIMITE_FIRMA = { maxRequests: 20, windowMs: 60_000 };
// Límite aparte y más estricto para intentos de PIN: 20/min alcanza para uso
// normal (reintentos por error de tipeo) pero no para probar los 10.000
// PIN de 4 dígitos posibles.
const LIMITE_INTENTO_PIN = { maxRequests: 5, windowMs: 300_000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const limite = await checkRateLimit(`firmar-liq:${sesion.uid}`, LIMITE_FIRMA);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiados intentos seguidos." }, { status: 429 });
  }

  try {
    const body = await request.json().catch(() => ({}));

    // El límite es POR DOCUMENTO: cuenta cada llamada (también las que firman bien),
    // así que con una llave por usuario, quien tenía más de 5 documentos por firmar
    // quedaba bloqueado 5 minutos sin haberse equivocado. El freno contra adivinar
    // el PIN es el bloqueo por intentos fallidos de `verificarPinFirma`.
    const limitePin = await checkRateLimit(`pin-intento:${sesion.uid}:${id}`, LIMITE_INTENTO_PIN);
    if (!limitePin.allowed) {
      return NextResponse.json({ error: "Demasiados intentos de PIN. Espera unos minutos." }, { status: 429 });
    }
    const verificacionPin = await verificarPinFirma(sesion.trabajadorId, body?.pin);
    if (!verificacionPin.ok) {
      return NextResponse.json(
        { error: verificacionPin.error, pinNoConfigurado: verificacionPin.pinNoConfigurado, pinDebeCambiar: verificacionPin.pinDebeCambiar },
        { status: verificacionPin.status },
      );
    }

    const liq = await liquidacionAdminRepository.getLiquidacion(id, sesion.organizationId);
    if (!liq || liq.trabajadorId !== sesion.trabajadorId) {
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }
    if (liq.estado === "borrador" || !liq.pdfStoragePath) {
      return NextResponse.json(
        { error: "Esta liquidación todavía no está emitida oficialmente." },
        { status: 409 },
      );
    }

    const firmadaEn = new Date().toISOString();
    const firmaIp = getClientIp(request);

    const resultado = await liquidacionAdminRepository.firmarLiquidacion(
      id,
      sesion.organizationId,
      sesion.trabajadorId,
      { firmadaEn, firmaIp },
    );

    if (!resultado.ok) {
      if (resultado.motivo === "ya_firmada") {
        // 409 y no 500: no es un error del sistema, es que ya estaba hecho.
        return NextResponse.json(
          { error: "Esta liquidación ya fue firmada.", yaFirmada: true },
          { status: 409 },
        );
      }
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "liquidacion_sueldo",
      entidadId: id,
      accion: "firmada_por_trabajador",
      realizadoPor: sesion.uid,
      rolUsuario: "PORTAL_TRABAJADOR",
      valorNuevo: { firmadaEn, periodo: liq.periodo, trabajadorId: sesion.trabajadorId },
      motivo: "Recibí conforme registrado desde el Portal del Trabajador",
      ipCliente: firmaIp,
    });

    return NextResponse.json({ ok: true, firmadaEn });
  } catch (error) {
    console.error("[api/portal/liquidaciones/firmar] Error:", error);
    return NextResponse.json({ error: "No se pudo registrar la firma." }, { status: 500 });
  }
}
