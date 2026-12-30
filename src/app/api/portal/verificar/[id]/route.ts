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
 *
 * ── Contratos, cartas y anexos (`&t=contrato|carta162|anexo`) ──────────────
 * El QR del PDF del contrato trae `t=contrato`; el de la carta de aviso del
 * art. 162, `t=carta162`, y el del anexo, `t=anexo`. Aquí solo se comprueba que el
 * código impreso sea el que el sistema guardó al generar el PDF (`integro: null`,
 * "no comprobado"): recalcular el contenido exigiría cargar el generador de PDF
 * en esta ruta pública. La respuesta lo dice, y la pantalla no afirma que los
 * datos no hayan cambiado.
 *
 * Las fechas salen como texto ISO o `null`.
 */
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { adminDb } from "@/lib/firebaseAdmin";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { aIso } from "@/lib/portal/documentos/fechasApi";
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

/** Quita guiones y espacios y pasa a mayúsculas, para comparar códigos pegados a mano. */
const normalizarCodigo = (c: string) => c.replace(/[\s-]/g, "").toUpperCase();

/**
 * Documentos cuyo QR trae `t=...` y que se comprueban contra el código guardado
 * al generar el PDF (sin recalcular el contenido: `integro: null`).
 */
const DOCUMENTOS_CON_CODIGO_GUARDADO = {
  contrato: { coleccion: "contratos_trabajo", nombre: "un contrato" },
  carta162: { coleccion: "cartas_aviso_162", nombre: "una carta de aviso de término" },
  anexo: { coleccion: "contratos_anexos", nombre: "un anexo de contrato" },
} as const;

type TipoConCodigoGuardado = keyof typeof DOCUMENTOS_CON_CODIGO_GUARDADO;

function esTipoConCodigoGuardado(t: string | null): t is TipoConCodigoGuardado {
  return t !== null && Object.prototype.hasOwnProperty.call(DOCUMENTOS_CON_CODIGO_GUARDADO, t);
}

/**
 * RUT del trabajador para mostrarlo enmascarado. El contrato lo guarda; la
 * carta y el anexo solo guardan el id del trabajador, que se lee de la ficha
 * de su misma organización.
 */
async function rutDelDocumento(c: Record<string, unknown>): Promise<string> {
  if (typeof c.trabajadorRut === "string" && c.trabajadorRut) return c.trabajadorRut;
  if (typeof c.trabajadorId !== "string" || !c.trabajadorId) return "";
  const t = await adminDb().collection("trabajadores").doc(c.trabajadorId).get();
  const ficha = t.exists ? (t.data() as Record<string, unknown>) : null;
  if (!ficha || ficha.organizationId !== c.organizationId) return "";
  return typeof ficha.rut === "string" ? ficha.rut : "";
}

async function verificarConCodigoGuardado(
  tipo: TipoConCodigoGuardado,
  id: string,
  codigoRecibido: string,
): Promise<NextResponse> {
  const { coleccion, nombre } = DOCUMENTOS_CON_CODIGO_GUARDADO[tipo];
  const snap = await adminDb().collection(coleccion).doc(id).get();
  const c = snap.exists ? (snap.data() as Record<string, unknown>) : null;
  const codigoEmitido = typeof c?.codigoVerificacion === "string" ? c.codigoVerificacion : "";

  if (!c || c.estadoContrato === "borrador" || c.estado === "borrador" || !codigoEmitido) {
    return NextResponse.json(
      { encontrado: false, mensaje: "No existe un documento emitido con ese identificador." },
      { status: 404 },
    );
  }

  if (!codigoRecibido) {
    return NextResponse.json({
      encontrado: true,
      requiereCodigo: true,
      mensaje: "Ingresa el código de verificación impreso al pie del documento para ver sus datos.",
    });
  }

  if (!hashesCoinciden(normalizarCodigo(codigoRecibido), normalizarCodigo(codigoEmitido))) {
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

  const [empresa, rut] = await Promise.all([
    liquidacionAdminRepository.getOrganizacion(String(c.organizationId ?? "")),
    rutDelDocumento(c),
  ]);
  return NextResponse.json({
    encontrado: true,
    valido: true,
    // No se recalcula el contenido: ver la cabecera de esta ruta.
    integro: null,
    documento: {
      tipo,
      periodo: null,
      empresa: empresa.nombre,
      rutTrabajador: enmascararRut(rut),
      emitidaEn: aIso(c.pdfGeneradoEn),
      firmada: Boolean(c.firmadaEn || c.firmado),
      firmadaEn: aIso(c.firmadaEn),
      codigoVerificacion: codigoEmitido,
    },
    aviso:
      `Esta verificación acredita que el código corresponde a ${nombre} emitido por ObraPro. ` +
      "No constituye una validación del Servicio de Impuestos Internos ni de la Dirección del Trabajo.",
  });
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
    const tipo = request.nextUrl.searchParams.get("t");
    if (esTipoConCodigoGuardado(tipo)) {
      return await verificarConCodigoGuardado(tipo, id, codigoRecibido);
    }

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
    if (!hashesCoinciden(normalizarCodigo(codigoRecibido), normalizarCodigo(codigoEmitido))) {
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
        tipo: "liquidacion",
        periodo: liq.periodo,
        empresa: empresa.nombre,
        rutTrabajador: enmascararRut(liq.trabajadorRut),
        emitidaEn: aIso(liq.emitidaEn),
        firmada: Boolean(liq.firmadaEn),
        firmadaEn: aIso(liq.firmadaEn),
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
