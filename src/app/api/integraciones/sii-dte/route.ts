/**
 * OBRAPRO CHILE — API: borrador de XML DTE (NO APTO PARA EMISIÓN)
 * POST /api/integraciones/sii-dte
 *
 * Body: {
 *   tipo: 33|34|39|41|61, folio, fecha?, emisor, receptor, detalle[],
 *   descuentoGlobal?, referenciaFolio?, referenciaTipo?, referenciaCodigo?,
 *   referenciaRazon?, referenciaFecha?
 * }
 *
 * ⚠ ESTO NO EMITE DOCUMENTOS TRIBUTARIOS. La advertencia completa, la lista de
 * las seis piezas que faltan (CAF, TED, firma, envío, acuse, RCV) y la
 * convención de precios bruto/neto por tipo de documento están en el módulo
 * generador: `src/lib/services/sii/dteXml.ts`. Léelo antes de tocar esto.
 *
 * La matemática tributaria y la construcción del XML viven en ese módulo, no
 * acá, por dos razones: son lógica pura y testeable (ver `dteXml.test.ts`), y
 * Next.js restringe qué se puede exportar desde un archivo `route.ts`.
 *
 * Esta ruta se queda con lo suyo: auth, rate limit y validación/sanitización
 * de la entrada.
 *
 * ✅ Verificado 18-sep-2026: ningún componente de la aplicación llama a esta
 * ruta. Existe, pero está desconectada.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
  EXPORT_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import {
  sanitizeString,
  sanitizeRUT,
  sanitizeNumber,
} from "@/lib/security/sanitize";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import {
  generarXMLDTE,
  TIPOS_DTE,
  CODIGOS_REFERENCIA,
  type DatosDTE,
  type DetalleItem,
  type TipoDTE,
} from "@/lib/services/sii/dteXml";

const TIPOS_VALIDOS: ReadonlySet<number> = new Set(TIPOS_DTE);

export async function POST(req: NextRequest) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;

  // SEGURIDAD (07-ago-2026): esta ruta genera un Documento Tributario
  // Electrónico. Corre con privilegios de servidor y no pasa por
  // firestore.rules, así que sin este control un miembro con rol `lector`
  // ("solo visualización" según la UI de Equipo) podía emitir DTEs.
  const forbidden = denyIfReadOnly(authResult.role);
  if (forbidden) return forbidden;

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`dte:${ip}`, EXPORT_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Body JSON inválido.");
  }

  const b = body as Partial<DatosDTE>;

  // ── Validación ─────────────────────────────────────────────────────────
  if (!b.tipo || !TIPOS_VALIDOS.has(b.tipo))
    return badRequestResponse(
      "tipo DTE inválido. Use 33 (Factura), 34 (Factura Exenta), 39 (Boleta), 41 (Boleta Exenta) o 61 (Nota Crédito).",
    );
  if (!b.folio || b.folio < 1) return badRequestResponse("folio inválido.");
  if (!b.emisor?.rut) return badRequestResponse("RUT emisor requerido.");
  if (!b.receptor?.rut) return badRequestResponse("RUT receptor requerido.");
  if (!b.detalle?.length)
    return badRequestResponse("Se requiere al menos un ítem de detalle.");

  // ⚠ AGREGADO 18-sep-2026: una nota de crédito SIN referencia al documento
  // que corrige es rechazada por el SII. Antes no se exigía, y además el
  // `referenciaTipo` es lo que determina si la NC es afecta o exenta (una NC
  // contra una factura exenta no lleva IVA), así que sin él la NC se emitía
  // siempre afecta, inventando un crédito fiscal inexistente.
  if (b.tipo === 61) {
    if (!b.referenciaFolio || b.referenciaFolio < 1)
      return badRequestResponse(
        "Una nota de crédito (61) requiere referenciaFolio: el folio del documento que corrige.",
      );
    if (!b.referenciaTipo || !TIPOS_VALIDOS.has(b.referenciaTipo))
      return badRequestResponse(
        "Una nota de crédito (61) requiere referenciaTipo válido: el tipo del documento que corrige.",
      );
  }

  // ⚠ CORREGIDO 18-sep-2026: `referenciaFolio` y `referenciaTipo` pasaban del
  // body al XML SIN sanitizar, a diferencia de todos los demás campos, y se
  // interpolaban crudos en <FolioRef> y <TpoDocRef> — inyección de XML
  // directa desde el cliente.
  if (b.referenciaTipo !== undefined && !TIPOS_VALIDOS.has(b.referenciaTipo))
    return badRequestResponse(
      `referenciaTipo inválido. Valores aceptados: ${[...TIPOS_DTE].join(", ")}.`,
    );
  if (
    b.referenciaCodigo !== undefined &&
    !CODIGOS_REFERENCIA.has(b.referenciaCodigo)
  )
    return badRequestResponse(
      "referenciaCodigo inválido. Use 1 (anula), 2 (corrige texto) o 3 (corrige montos).",
    );

  // ── Sanitización ───────────────────────────────────────────────────────
  const datos: DatosDTE = {
    tipo: b.tipo as TipoDTE,
    folio: sanitizeNumber(b.folio, 1, 9_999_999),
    fecha: b.fecha,
    emisor: {
      rut: sanitizeRUT(b.emisor.rut),
      razonSocial: sanitizeString(b.emisor.razonSocial, 100),
      giro: sanitizeString(b.emisor.giro, 80),
      telefono: b.emisor.telefono
        ? sanitizeString(b.emisor.telefono, 20)
        : undefined,
      email: b.emisor.email,
      direccion: sanitizeString(b.emisor.direccion, 70),
      comuna: sanitizeString(b.emisor.comuna, 20),
      ciudad: sanitizeString(b.emisor.ciudad, 20),
    },
    receptor: {
      rut: sanitizeRUT(b.receptor.rut),
      razonSocial: sanitizeString(b.receptor.razonSocial, 100),
      giro: b.receptor.giro ? sanitizeString(b.receptor.giro, 40) : undefined,
      direccion: b.receptor.direccion
        ? sanitizeString(b.receptor.direccion, 70)
        : undefined,
      comuna: b.receptor.comuna
        ? sanitizeString(b.receptor.comuna, 20)
        : undefined,
      ciudad: b.receptor.ciudad
        ? sanitizeString(b.receptor.ciudad, 20)
        : undefined,
    },
    detalle: (b.detalle ?? []).slice(0, 60).map((item) => ({
      nombre: sanitizeString((item as DetalleItem).nombre, 80),
      cantidad: sanitizeNumber((item as DetalleItem).cantidad, 0, 1_000_000),
      unidad: sanitizeString((item as DetalleItem).unidad ?? "UN", 20),
      precioUnitario: sanitizeNumber(
        (item as DetalleItem).precioUnitario,
        0,
        999_999_999,
      ),
      descuento: (item as DetalleItem).descuento
        ? sanitizeNumber((item as DetalleItem).descuento, 0, 100)
        : undefined,
    })),
    descuentoGlobal: sanitizeNumber(b.descuentoGlobal, 0, 100),
    referenciaFolio: b.referenciaFolio
      ? sanitizeNumber(b.referenciaFolio, 1, 9_999_999)
      : undefined,
    referenciaTipo: b.referenciaTipo
      ? sanitizeNumber(b.referenciaTipo, 33, 61)
      : undefined,
    referenciaCodigo: b.referenciaCodigo
      ? sanitizeNumber(b.referenciaCodigo, 1, 3)
      : undefined,
    referenciaRazon: b.referenciaRazon
      ? sanitizeString(b.referenciaRazon, 90)
      : undefined,
    referenciaFecha: b.referenciaFecha,
  };

  try {
    const xml = generarXMLDTE(datos);
    return new NextResponse(xml, {
      status: 200,
      headers: {
        ...rateLimitHeaders(rl),
        // El charset debe coincidir con la declaración del XML y con los bytes
        // que Next.js realmente emite (UTF-8). Ver la nota de encoding en
        // dteXml.ts: antes acá decía ISO-8859-1 y producía mojibake.
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="DTE_${datos.tipo}_${datos.folio}.xml"`,
      },
    });
  } catch (err) {
    console.error("[/api/integraciones/sii-dte]", err);
    return NextResponse.json(
      { error: "Error al generar el DTE." },
      { status: 500 },
    );
  }
}
