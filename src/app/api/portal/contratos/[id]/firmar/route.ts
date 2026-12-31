/**
 * POST /api/portal/contratos/[id]/firmar
 *
 * Registra el "recibí conforme" del trabajador sobre su contrato de trabajo
 * (firma electrónica simple: identidad autenticada + fecha + IP, Ley
 * 19.799) — mismo patrón exacto que
 * `/api/portal/liquidaciones/[id]/firmar/route.ts`.
 *
 * La fecha y la IP las pone el SERVIDOR, nunca el cliente. Solo se puede
 * firmar un contrato que ya salió de "borrador": uno en borrador es trabajo
 * interno de RRHH que todavía puede cambiar.
 *
 * Exige además el PIN de Firma Electrónica del trabajador (ver
 * `@/lib/auth/pinFirma`), verificado server-side — no comparado en el
 * cliente contra `localStorage` como ocurría antes.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { verificarPinFirma } from "@/lib/auth/pinFirma";

export const runtime = "nodejs";

const LIMITE_FIRMA = { maxRequests: 20, windowMs: 60_000 };
const LIMITE_INTENTO_PIN = { maxRequests: 5, windowMs: 300_000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const limite = await checkRateLimit(`firmar-contrato:${sesion.uid}`, LIMITE_FIRMA);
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

    const contrato = await documentosLaboralesAdminRepository.getContrato(id, sesion.organizationId);
    if (!contrato || contrato.trabajadorId !== sesion.trabajadorId) {
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }
    if (contrato.estadoContrato === "borrador") {
      return NextResponse.json(
        { error: "Este contrato todavía no está disponible para firma." },
        { status: 409 },
      );
    }

    const firmadaEn = new Date().toISOString();
    const firmaIp = getClientIp(request);

    const resultado = await documentosLaboralesAdminRepository.firmarContrato(
      id,
      sesion.organizationId,
      sesion.trabajadorId,
      { firmadaEn, firmaIp },
    );

    if (!resultado.ok) {
      if (resultado.motivo === "ya_firmado") {
        return NextResponse.json(
          { error: "Este contrato ya fue firmado.", yaFirmada: true },
          { status: 409 },
        );
      }
      if (resultado.motivo === "no_disponible_para_firma") {
        return NextResponse.json(
          { error: "Este contrato todavía no está disponible para firma." },
          { status: 409 },
        );
      }
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "contrato_trabajo",
      entidadId: id,
      accion: "firmado_por_trabajador",
      realizadoPor: sesion.uid,
      rolUsuario: "PORTAL_TRABAJADOR",
      valorNuevo: { firmadaEn, trabajadorId: sesion.trabajadorId },
      motivo: "Recibí conforme de contrato registrado desde el Portal del Trabajador",
      ipCliente: firmaIp,
    });

    return NextResponse.json({ ok: true, firmadaEn });
  } catch (error) {
    console.error("[api/portal/contratos/firmar] Error:", error);
    return NextResponse.json({ error: "No se pudo registrar la firma." }, { status: 500 });
  }
}
