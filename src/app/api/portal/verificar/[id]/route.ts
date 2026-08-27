/**
 * GET /api/portal/verificar/[id]?c=CODIGO
 *
 * Verificación pública de autenticidad de una liquidación impresa. Es el
 * destino del QR y del enlace que van al pie del PDF.
 *
 * ── Qué comprueba y qué NO ──────────────────────────────────────────────────
 * Comprueba dos cosas distintas:
 *   1. Que el documento exista y que el código impreso corresponda al que el
 *      sistema calculó al emitirlo.
 *   2. Que los datos guardados sigan produciendo ese mismo código, recalculando
 *      el hash del payload canónico. Si alguien editó un monto en la base
 *      después de emitir, el recálculo no coincide y se informa como alterado.
 *
 * NO es una validación del SII ni de la Dirección del Trabajo, y el texto que
 * devuelve lo dice explícitamente. Afirmar lo contrario sería el mismo tipo de
 * sello fabricado que este proyecto ya corrigió en `pdfService.ts`.
 *
 * ── Por qué exige el código ─────────────────────────────────────────────────
 * Sin `?c=`, responde solo si el id existe, sin datos. Así el enlace sirve a
 * quien tiene el papel en la mano y no se convierte en un buscador de
 * liquidaciones ajenas probando identificadores.
 */
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import {
  construirPayloadCanonico,
  formatearCodigoVerificacion,
  hashesCoinciden,
} from "@/lib/domain/hr/liquidacionVerificacion";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

/** Ruta pública: se limita por IP para que nadie intente adivinar códigos. */
const LIMITE_VERIFICACION = { maxRequests: 20, windowMs: 60_000 };

/** Deja visibles solo los últimos caracteres del RUT. */
function enmascararRut(rut: string): string {
  const limpio = rut.trim();
  if (limpio.length <= 4) return "•••";
  return `•••••${limpio.slice(-5)}`;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const codigoRecibido = (request.nextUrl.searchParams.get("c") ?? "").trim().toUpperCase();

  const limite = await checkRateLimit(`verificar-liq:${getClientIp(request)}`, LIMITE_VERIFICACION);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas verificaciones seguidas. Inténtalo en un minuto." },
      { status: 429 },
    );
  }

  try {
    const liq = await liquidacionAdminRepository.getLiquidacionParaVerificacion(id);

    if (!liq || liq.estado === "borrador" || !liq.contenidoHash) {
      return NextResponse.json(
        { encontrado: false, mensaje: "No existe un documento emitido con ese identificador." },
        { status: 404 },
      );
    }

    if (!codigoRecibido) {
      return NextResponse.json({
        encontrado: true,
        requiereCodigo: true,
        mensaje:
          "Ingresa el código de verificación impreso al pie del documento para ver sus datos.",
      });
    }

    const codigoEmitido = formatearCodigoVerificacion(liq.contenidoHash);
    if (!hashesCoinciden(codigoRecibido, codigoEmitido)) {
      return NextResponse.json(
        {
          encontrado: true,
          valido: false,
          mensaje:
            "El código no corresponde a este documento. Verifica que lo hayas copiado completo, " +
            "tal como aparece al pie del PDF.",
        },
        { status: 200 },
      );
    }

    // Recálculo: detecta que los datos hayan cambiado DESPUÉS de emitir.
    const hashActual = createHash("sha256").update(construirPayloadCanonico(liq)).digest("hex");
    const integro = hashesCoinciden(hashActual, liq.contenidoHash);

    const empresa = await liquidacionAdminRepository.getOrganizacion(liq.organizationId);

    return NextResponse.json({
      encontrado: true,
      valido: true,
      integro,
      documento: {
        // Datos suficientes para confirmar que el papel es el que dice ser,
        // sin publicar remuneraciones ni el nombre completo del trabajador.
        periodo: liq.periodo,
        empresa: empresa.nombre,
        rutTrabajador: enmascararRut(liq.trabajadorRut),
        emitidaEn: liq.emitidaEn ?? null,
        firmada: Boolean(liq.firmadaEn),
        firmadaEn: liq.firmadaEn ?? null,
        codigoVerificacion: codigoEmitido,
      },
      aviso:
        "Esta verificación acredita la integridad del documento emitido por ObraPro. " +
        "No constituye una validación del Servicio de Impuestos Internos ni de la Dirección del Trabajo.",
    });
  } catch (error) {
    console.error("[api/portal/verificar] Error:", error);
    return NextResponse.json({ error: "No se pudo verificar el documento." }, { status: 500 });
  }
}
