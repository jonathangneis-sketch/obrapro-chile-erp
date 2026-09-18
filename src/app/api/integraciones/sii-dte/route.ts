/**
 * OBRAPRO CHILE — API: borrador de XML DTE (NO APTO PARA EMISIÓN)
 * POST /api/integraciones/sii-dte
 * Body: { tipo: 33|39|61, datos: DatosFactura }
 *
 * ⚠ ESTO NO EMITE DOCUMENTOS TRIBUTARIOS. LEER ANTES DE USAR.
 *
 * La cabecera anterior decía "Genera el XML DTE según SII Chile (Resolución
 * Ex. SII N°45 de 2003)". Esa afirmación era falsa y se corrige aquí
 * (07-ago-2026): un DTE conforme a esa resolución exige seis piezas, y de
 * las seis hay CERO implementadas:
 *
 *   1. CAF (Código de Autorización de Folios)  → no existe
 *   2. TED (Timbre Electrónico del Documento)  → no existe
 *   3. Firma digital con certificado           → no existe
 *   4. Envío al SII (maullin/palena)           → no existe
 *   5. Acuse de recibo / estado del documento  → no existe
 *   6. Registro de Compras y Ventas (RCV)      → no existe
 *
 * Lo que esta ruta produce es un XML **con la forma** de un DTE: encabezado,
 * emisor, receptor, totales y detalle. Sirve como borrador o para desarrollo
 * del formato. Un documento sin timbre ni firma no tiene ninguna validez
 * tributaria y el SII lo rechaza.
 *
 * Además, ningún componente de la aplicación llama a esta ruta hoy
 * (verificado por grep, ago-2026): existe, pero está desconectada.
 *
 * Para emitir de verdad hay dos caminos, y ambos son proyecto aparte:
 *   a) integrar un proveedor DTE ya certificado, o
 *   b) certificar ObraPro ante el SII (set de pruebas → simulación →
 *      intercambio → muestras de impresión → registro como emisor).
 *
 * ✅ Lo que sí tiene: Auth + rate limit + sanitización de entradas.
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
import { IVA_TASA } from "@/lib/kernel/constants/tributario";

function rutSinDV(rut: string): string {
  return rut.replace(/[^0-9kK]/g, "").slice(0, -1);
}

function dvRut(rut: string): string {
  const clean = rut.replace(/[^0-9kK]/g, "");
  return clean.slice(-1).toUpperCase();
}

function formatRutSII(rut: string): string {
  const clean = rut.replace(/[^0-9kK]/g, "");
  const nums = clean.slice(0, -1);
  const dv = clean.slice(-1).toUpperCase();
  return `${nums}-${dv}`;
}

function isoDate(d?: string): string {
  return d ? d.slice(0, 10) : new Date().toISOString().slice(0, 10);
}

interface DatosEmisor {
  rut: string;
  razonSocial: string;
  giro: string;
  telefono?: string;
  email?: string;
  direccion: string;
  comuna: string;
  ciudad: string;
}

interface DatosReceptor {
  rut: string;
  razonSocial: string;
  giro?: string;
  direccion?: string;
  comuna?: string;
  ciudad?: string;
}

interface DetalleItem {
  nombre: string;
  cantidad: number;
  unidad: string;
  precioUnitario: number;
  descuento?: number;
}

interface DatosDTE {
  tipo: 33 | 34 | 39 | 41 | 61; // 33=Factura, 34=FacturaExenta, 39=Boleta, 41=BoletaExenta, 61=Nota de crédito
  folio: number;
  fecha?: string;
  emisor: DatosEmisor;
  receptor: DatosReceptor;
  detalle: DetalleItem[];
  descuentoGlobal?: number; // %
  referenciaFolio?: number; // Para NC
  referenciaTipo?: number; // Tipo doc referenciado
}

function generarXMLDTE(datos: DatosDTE): string {
  const {
    tipo,
    folio,
    fecha,
    emisor,
    receptor,
    detalle,
    descuentoGlobal = 0,
    referenciaFolio,
    referenciaTipo,
  } = datos;

  /**
   * BUG TRIBUTARIO CORREGIDO:
   * 1. 34 y 41 son exentos.
   * 2. 39 y 41 son boletas, lo que significa que el precio unitario ingresado YA incluye IVA (es Bruto),
   *    y no se debe calcular IVA adicional sobre el subtotal.
   * 3. 33 y 61 asumen precios NETOS.
   */
  const esExento = tipo === 34 || tipo === 41;
  const esBoleta = tipo === 39 || tipo === 41;

  const subtotal = detalle.reduce(
    (s, i) =>
      s + i.cantidad * i.precioUnitario * (1 - (i.descuento ?? 0) / 100),
    0,
  );
  const descGlobal = subtotal * (descuentoGlobal / 100);
  const montoBase = Math.round(subtotal - descGlobal);

  let neto = 0;
  let exento = 0;
  let iva = 0;
  let total = 0;

  if (esExento) {
    exento = montoBase;
    total = exento;
  } else if (esBoleta) {
    // 39: El monto ingresado ya es Bruto (con IVA)
    total = montoBase;
  } else {
    // 33, 61: El monto ingresado es Neto
    neto = montoBase;
    iva = Math.round(neto * IVA_TASA);
    total = neto + iva;
  }

  const tipoNombre: Record<number, string> = {
    33: "FACTURA ELECTRÓNICA",
    34: "FACTURA NO AFECTA O EXENTA ELECTRÓNICA",
    39: "BOLETA ELECTRÓNICA",
    41: "BOLETA NO AFECTA O EXENTA ELECTRÓNICA",
    61: "NOTA DE CRÉDITO ELECTRÓNICA",
  };

  const detalleXML = detalle
    .map(
      (item, i) => `
      <Detalle>
        <NroLinDet>${i + 1}</NroLinDet>
        <NmbItem>${sanitizeString(item.nombre, 80)}</NmbItem>
        <QtyItem>${item.cantidad}</QtyItem>
        <UnmdItem>${sanitizeString(item.unidad ?? "UN", 20)}</UnmdItem>
        <PrcItem>${Math.round(item.precioUnitario)}</PrcItem>
        ${item.descuento ? `<DescuentoPct>${item.descuento}</DescuentoPct>` : ""}
        <MontoItem>${Math.round(item.cantidad * item.precioUnitario * (1 - (item.descuento ?? 0) / 100))}</MontoItem>
      </Detalle>`,
    )
    .join("\n");

  const referenciaXML = referenciaFolio
    ? `
    <Referencia>
      <NroLinRef>1</NroLinRef>
      <TpoDocRef>${referenciaTipo ?? 33}</TpoDocRef>
      <FolioRef>${referenciaFolio}</FolioRef>
      <FchRef>${isoDate(fecha)}</FchRef>
      <CodRef>1</CodRef>
      <RazonRef>Anulación de documento</RazonRef>
    </Referencia>`
    : "";

  return `<?xml version="1.0" encoding="ISO-8859-1"?>
<DTE version="1.0">
  <Documento ID="DTE-${tipo}F${folio}">
    <Encabezado>
      <IdDoc>
        <TipoDTE>${tipo}</TipoDTE>
        <Folio>${folio}</Folio>
        <FchEmis>${isoDate(fecha)}</FchEmis>
        <IndTraslado>0</IndTraslado>
        <TpoTranCompra>1</TpoTranCompra>
        <TpoTranVenta>1</TpoTranVenta>
        <FmaPago>1</FmaPago>
      </IdDoc>
      <Emisor>
        <RUTEmisor>${formatRutSII(emisor.rut)}</RUTEmisor>
        <RznSoc>${sanitizeString(emisor.razonSocial, 100)}</RznSoc>
        <GiroEmis>${sanitizeString(emisor.giro, 80)}</GiroEmis>
        ${emisor.telefono ? `<Telefono>${sanitizeString(emisor.telefono, 20)}</Telefono>` : ""}
        ${emisor.email ? `<CorreoEmisor>${sanitizeString(emisor.email, 80)}</CorreoEmisor>` : ""}
        <DirOrigen>${sanitizeString(emisor.direccion, 70)}</DirOrigen>
        <CmnaOrigen>${sanitizeString(emisor.comuna, 20)}</CmnaOrigen>
        <CiudadOrigen>${sanitizeString(emisor.ciudad, 20)}</CiudadOrigen>
      </Emisor>
      <Receptor>
        <RUTRecep>${formatRutSII(receptor.rut)}</RUTRecep>
        <RznSocRecep>${sanitizeString(receptor.razonSocial, 100)}</RznSocRecep>
        ${receptor.giro ? `<GiroRecep>${sanitizeString(receptor.giro, 40)}</GiroRecep>` : ""}
        ${receptor.direccion ? `<DirRecep>${sanitizeString(receptor.direccion, 70)}</DirRecep>` : ""}
        ${receptor.comuna ? `<CmnaRecep>${sanitizeString(receptor.comuna, 20)}</CmnaRecep>` : ""}
        ${receptor.ciudad ? `<CiudadRecep>${sanitizeString(receptor.ciudad, 20)}</CiudadRecep>` : ""}
      </Receptor>
      <Totales>
        ${neto > 0 && !esBoleta ? `<MntNeto>${neto}</MntNeto>` : ""}
        ${exento > 0 ? `<MntExe>${exento}</MntExe>` : ""}
        ${neto > 0 && !esBoleta ? `<TasaIVA>${IVA_TASA * 100}</TasaIVA>` : ""}
        ${neto > 0 && !esBoleta ? `<IVA>${iva}</IVA>` : ""}
        <MntTotal>${total}</MntTotal>
      </Totales>
    </Encabezado>
    ${detalleXML}
    ${referenciaXML}
  </Documento>
</DTE>
<!-- ${tipoNombre[tipo]} N° ${folio} | ObraPro Chile | Ambiente: ${process.env.SII_AMBIENTE ?? "certificacion"} -->
<!-- PENDIENTE FIRMA DIGITAL: aplicar xmlsec1 o sii-firma con certificado .pfx -->`;
}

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
  if (!b.tipo || ![33, 34, 39, 41, 61].includes(b.tipo))
    return badRequestResponse(
      "tipo DTE inválido. Use 33 (Factura), 34 (Factura Exenta), 39 (Boleta), 41 (Boleta Exenta) o 61 (Nota Crédito).",
    );
  if (!b.folio || b.folio < 1) return badRequestResponse("folio inválido.");
  if (!b.emisor?.rut) return badRequestResponse("RUT emisor requerido.");
  if (!b.receptor?.rut) return badRequestResponse("RUT receptor requerido.");
  if (!b.detalle?.length)
    return badRequestResponse("Se requiere al menos un ítem de detalle.");

  // Sanitizar entradas
  const datos: DatosDTE = {
    tipo: b.tipo,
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
    referenciaFolio: b.referenciaFolio,
    referenciaTipo: b.referenciaTipo,
  };

  try {
    const xml = generarXMLDTE(datos);
    return new NextResponse(xml, {
      status: 200,
      headers: {
        ...rateLimitHeaders(rl),
        "Content-Type": "application/xml; charset=ISO-8859-1",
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
