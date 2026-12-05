/**
 * OBRAPRO CHILE — Generador de XML DTE (BORRADOR, **NO APTO PARA EMISIÓN**)
 *
 * ⚠ ADVERTENCIA REFORZADA (18-sep-2026). Léela completa antes de conectar
 * esto a cualquier cosa.
 *
 * Este módulo ahora produce montos correctos y un XML bien formado. Eso lo
 * hace MÁS peligroso que antes, no menos: un generador cuya matemática cuadra
 * se ve confiable, y la tentación de enchufarlo a una caja real es
 * proporcional. No lo hagas. Un DTE conforme a la Res. Ex. SII N°45/2003
 * exige seis piezas, y de las seis sigue habiendo CERO implementadas:
 *
 *   1. CAF (Código de Autorización de Folios)  → no existe
 *   2. TED (Timbre Electrónico del Documento)  → no existe
 *   3. Firma digital con certificado           → no existe
 *   4. Envío al SII (maullin/palena)           → no existe
 *   5. Acuse de recibo / estado del documento  → no existe
 *   6. Registro de Compras y Ventas (RCV)      → no existe
 *
 * Un documento sin timbre ni firma no tiene ninguna validez tributaria y el
 * SII lo rechaza. Lo que se genera acá es un borrador con la FORMA de un DTE,
 * útil para desarrollo del formato y para revisión con el contador.
 *
 * Para emitir de verdad hay dos caminos, y ambos son proyecto aparte:
 *   a) integrar un proveedor DTE ya certificado, o
 *   b) certificar ObraPro ante el SII (set de pruebas → simulación →
 *      intercambio → muestras de impresión → registro como emisor).
 *
 * ✔ ELEGIDO (oct-2026): camino (a). La emisión real vive en
 *   `./proveedores/` + `./emisionDte.ts` + `./dteProvider.ts`. Este generador
 *   de XML NO se usa en la emisión (el proveedor genera, timbra y firma el
 *   XML); sigue como borrador para revisión con el contador.
 *
 * ── Convención de precios (definirla en la UI antes de conectar nada) ──────
 *
 * El significado de `precioUnitario` DEPENDE del tipo de documento:
 *   - Boletas (39, 41): viene BRUTO, con IVA ya incluido.
 *   - Facturas y NC (33, 34, 61): viene NETO, sin IVA.
 *
 * Si la pantalla de emisión usa un único campo "precio" sin decir cuál de las
 * dos cosas es, el mismo 10.000 tecleado produce un total de 10.000 en boleta
 * y de 11.900 en factura. Eso es una trampa para el usuario: la UI debe
 * mostrar un selector "precios con/sin IVA" o un preview en vivo del
 * neto/IVA/total antes de emitir.
 */

import { fechaISOChile } from "@/lib/utils/fechaChile";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import { ivaDesdeNeto, desglosarBruto } from "@/lib/domain/financial/money";
import { sanitizeString } from "@/lib/security/sanitize";

// ── Tipos de documento ───────────────────────────────────────────────────────

/** 33=Factura, 34=Factura Exenta, 39=Boleta, 41=Boleta Exenta, 61=Nota de Crédito */
export const TIPOS_DTE = [33, 34, 39, 41, 61] as const;
export type TipoDTE = (typeof TIPOS_DTE)[number];

/** Documentos no afectos a IVA. */
const TIPOS_EXENTOS: ReadonlySet<number> = new Set([34, 41]);

/** Boletas: el `precioUnitario` del detalle viene BRUTO (IVA incluido). */
const TIPOS_BOLETA: ReadonlySet<number> = new Set([39, 41]);

/**
 * Códigos de referencia del SII para notas de crédito:
 *   1 = anula el documento de referencia
 *   2 = corrige el texto del documento de referencia
 *   3 = corrige montos
 *
 * Antes esto estaba hardcodeado en 1, así que TODA nota de crédito se
 * declaraba como anulación total del documento original — una devolución
 * parcial reversaba el IVA completo de la factura referenciada.
 */
export const CODIGOS_REFERENCIA: ReadonlySet<number> = new Set([1, 2, 3]);

const RAZON_REFERENCIA_POR_DEFECTO: Record<number, string> = {
  1: "Anula documento de referencia",
  2: "Corrige texto del documento de referencia",
  3: "Corrige montos",
};

/** Tasa IVA en puntos porcentuales para el tag <TasaIVA>, sin cola decimal. */
const TASA_IVA_PCT = Math.round(IVA_TASA * 10000) / 100;

// ── Interfaces ───────────────────────────────────────────────────────────────

export interface DatosEmisor {
  rut: string;
  razonSocial: string;
  giro: string;
  telefono?: string;
  email?: string;
  direccion: string;
  comuna: string;
  ciudad: string;
}

export interface DatosReceptor {
  rut: string;
  razonSocial: string;
  giro?: string;
  direccion?: string;
  comuna?: string;
  ciudad?: string;
}

export interface DetalleItem {
  nombre: string;
  cantidad: number;
  unidad: string;
  precioUnitario: number;
  /** Descuento de línea, en % */
  descuento?: number;
}

export interface DatosDTE {
  tipo: TipoDTE;
  folio: number;
  fecha?: string;
  emisor: DatosEmisor;
  receptor: DatosReceptor;
  detalle: DetalleItem[];
  /** Descuento global, en % */
  descuentoGlobal?: number;
  referenciaFolio?: number;
  referenciaTipo?: number;
  /** 1 | 2 | 3 — ver CODIGOS_REFERENCIA */
  referenciaCodigo?: number;
  referenciaRazon?: string;
  /** Fecha de emisión del documento REFERENCIADO (no la de esta NC). */
  referenciaFecha?: string;
}

export interface TotalesDTE {
  /** Suma de los <MontoItem>, que ya vienen redondeados a entero. */
  sumaDetalle: number;
  /** Descuento global expresado en pesos (no en %). */
  descuentoGlobalMonto: number;
  montoBase: number;
  neto: number;
  exento: number;
  iva: number;
  total: number;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Escapa las cinco entidades XML. El `&` va PRIMERO: si se escapara al final,
 * los `&` de las entidades recién insertadas se volverían a escapar y saldría
 * `&amp;lt;`.
 *
 * Esto NO reemplaza a `sanitizeString`: esa función es un saneador anti-XSS
 * (quita tags HTML, scripts, null bytes) y deja pasar el `&` intacto, porque
 * para HTML no es peligroso. Para XML sí lo es: una razón social como
 * "PEREZ & CIA LTDA" — de lo más común en Chile — producía un documento
 * malformado que ningún parser acepta.
 *
 * Orden correcto y único punto de aplicación: sanitizar primero, escapar
 * después, una sola vez, en la interpolación. Usa `txt()` y no llames a esto
 * por separado sobre un valor ya escapado.
 */
export function escapeXML(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Sanitiza y escapa en el orden correcto. Único helper para texto en el XML. */
function txt(value: unknown, maxLen: number): string {
  return escapeXML(sanitizeString(value, maxLen));
}

function formatRutSII(rut: string): string {
  const clean = rut.replace(/[^0-9kK]/g, "");
  const nums = clean.slice(0, -1);
  const dv = clean.slice(-1).toUpperCase();
  return `${nums}-${dv}`;
}

function isoDate(d?: string): string {
  return d ? d.slice(0, 10) : fechaISOChile();
}

/**
 * Quita las líneas que quedan en blanco cuando un tag opcional no se emite.
 * Es puramente cosmético —el XML es válido igual— pero este borrador lo lee
 * un contador, y un documento lleno de líneas vacías se revisa peor.
 */
function limpiarLineasVacias(xml: string): string {
  return xml
    .split("\n")
    .filter((linea) => linea.trim().length > 0)
    .join("\n");
}

/** Monto de una línea, redondeado a entero (CLP no admite decimales). */
export function montoItem(item: DetalleItem): number {
  return Math.round(
    item.cantidad * item.precioUnitario * (1 - (item.descuento ?? 0) / 100),
  );
}

/**
 * Un documento es exento si su tipo lo es, o si es una nota de crédito que
 * referencia un documento exento.
 *
 * Antes la NC (61) caía siempre en la rama afecta y se le sumaba 19%. Acreditar
 * una factura exenta con IVA inventa un crédito fiscal que nunca existió.
 */
export function esDocumentoExento(
  tipo: number,
  referenciaTipo?: number,
): boolean {
  if (TIPOS_EXENTOS.has(tipo)) return true;
  if (
    tipo === 61 &&
    referenciaTipo !== undefined &&
    TIPOS_EXENTOS.has(referenciaTipo)
  ) {
    return true;
  }
  return false;
}

// ── Cálculo de totales ───────────────────────────────────────────────────────

/**
 * Calcula los totales del documento.
 *
 * Dos invariantes que el SII valida y que acá se garantizan por construcción:
 *
 *   (a) `neto + iva + exento === total`
 *   (b) `sumaDetalle - descuentoGlobalMonto === montoBase`
 *
 * Para que (b) se cumpla, el subtotal se arma sumando los <MontoItem> YA
 * redondeados, no los productos en punto flotante. Antes se sumaban los
 * productos sin redondear y se redondeaba una sola vez al final: tres líneas
 * de 33,4 daban MontoItem 33+33+33 = 99 contra un montoBase de 100, y el SII
 * rechaza el documento por descuadre entre detalle y totales.
 *
 * Para que (a) se cumpla en el sentido bruto→neto, el IVA se calcula como
 * RESIDUO (`montoBase - neto`) y no como `Math.round(neto * IVA_TASA)`. Con un
 * bruto de 53: neto = round(53/1.19) = 45, y round(45*0.19) = 9, que suma 54 —
 * un peso inventado. Como residuo da 8 y cierra exacto en 53.
 *
 * ⚠ OJO al revisar una boleta 39: como el detalle viene BRUTO (y por eso el
 * XML declara <IndMntNeto>2</IndMntNeto>), la suma de los <MontoItem> cuadra
 * con <MntTotal>, NO con <MntNeto>. Eso es correcto y no hay que "arreglarlo":
 * el neto es un valor derivado hacia atrás para declarar el débito fiscal.
 */
export function calcularTotales(
  tipo: number,
  detalle: DetalleItem[],
  descuentoGlobalPct = 0,
  referenciaTipo?: number,
): TotalesDTE {
  const sumaDetalle = detalle.reduce((s, item) => s + montoItem(item), 0);

  const descuentoGlobalMonto = Math.round(
    sumaDetalle * (descuentoGlobalPct / 100),
  );
  const montoBase = sumaDetalle - descuentoGlobalMonto;

  const esExento = esDocumentoExento(tipo, referenciaTipo);
  const esBoleta = TIPOS_BOLETA.has(tipo);

  let neto = 0;
  let exento = 0;
  let iva = 0;
  let total = 0;

  if (esExento) {
    exento = montoBase;
    total = exento;
  } else if (esBoleta) {
    // Boleta afecta (39): el detalle viene BRUTO, así que el total ES el
    // montoBase y el neto se extrae hacia atrás. El desglose neto/IVA es
    // obligatorio: es lo que constituye el débito fiscal. Antes esta rama
    // dejaba neto e iva en 0 y el XML declaraba una boleta afecta con IVA
    // cero, que es el mismo error tributario que se venía a corregir.
    total = montoBase;
    ({ neto, iva } = desglosarBruto(montoBase));
  } else {
    // Facturas y NC afectas (33, 61): el detalle viene NETO.
    neto = montoBase;
    iva = ivaDesdeNeto(neto);
    total = neto + iva;
  }

  return {
    sumaDetalle,
    descuentoGlobalMonto,
    montoBase,
    neto,
    exento,
    iva,
    total,
  };
}

// ── Generación del XML ───────────────────────────────────────────────────────

const TIPO_NOMBRE: Record<number, string> = {
  33: "FACTURA ELECTRÓNICA",
  34: "FACTURA NO AFECTA O EXENTA ELECTRÓNICA",
  39: "BOLETA ELECTRÓNICA",
  41: "BOLETA NO AFECTA O EXENTA ELECTRÓNICA",
  61: "NOTA DE CRÉDITO ELECTRÓNICA",
};

export function generarXMLDTE(datos: DatosDTE): string {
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
    referenciaCodigo = 1,
    referenciaRazon,
    referenciaFecha,
  } = datos;

  const t = calcularTotales(tipo, detalle, descuentoGlobal, referenciaTipo);

  const detalleXML = detalle
    .map(
      (item, i) => `
      <Detalle>
        <NroLinDet>${i + 1}</NroLinDet>
        <NmbItem>${txt(item.nombre, 80)}</NmbItem>
        <QtyItem>${item.cantidad}</QtyItem>
        <UnmdItem>${txt(item.unidad ?? "UN", 20)}</UnmdItem>
        <PrcItem>${Math.round(item.precioUnitario)}</PrcItem>
        ${item.descuento ? `<DescuentoPct>${item.descuento}</DescuentoPct>` : ""}
        <MontoItem>${montoItem(item)}</MontoItem>
      </Detalle>`,
    )
    .join("\n");

  // El descuento global se declara como nodo propio y EN PESOS (TpoValor $),
  // no en porcentaje: así la aritmética cierra exacta y el receptor no tiene
  // que redondear igual que nosotros para llegar al mismo número. Sin este
  // nodo, la suma del detalle excedía al MntTotal sin nada que lo explicara.
  const descuentoXML =
    t.descuentoGlobalMonto > 0
      ? `
    <DscRcgGlobal>
      <NroLinDR>1</NroLinDR>
      <TpoMov>D</TpoMov>
      <GlosaDR>Descuento global</GlosaDR>
      <TpoValor>$</TpoValor>
      <ValorDR>${t.descuentoGlobalMonto}</ValorDR>
    </DscRcgGlobal>`
      : "";

  const referenciaXML = referenciaFolio
    ? `
    <Referencia>
      <NroLinRef>1</NroLinRef>
      <TpoDocRef>${referenciaTipo ?? 33}</TpoDocRef>
      <FolioRef>${referenciaFolio}</FolioRef>
      <FchRef>${isoDate(referenciaFecha ?? fecha)}</FchRef>
      <CodRef>${referenciaCodigo}</CodRef>
      <RazonRef>${txt(
        referenciaRazon ??
          RAZON_REFERENCIA_POR_DEFECTO[referenciaCodigo] ??
          RAZON_REFERENCIA_POR_DEFECTO[1],
        90,
      )}</RazonRef>
    </Referencia>`
    : "";

  // ⚠ Encoding: los DTE reales del SII se especifican en ISO-8859-1. Acá se
  // declara UTF-8 a propósito, porque Next.js serializa el string de respuesta
  // como UTF-8: declarar ISO-8859-1 sobre bytes UTF-8 producía mojibake en
  // cualquier "PEÑA" o "CONSTRUCCIÓN". Para un borrador, lo correcto es que la
  // declaración coincida con los bytes. Al integrar un proveedor real habrá
  // que CODIFICAR de verdad a latin-1 (Buffer.from(xml, "latin1")), no solo
  // cambiar la etiqueta.
  return limpiarLineasVacias(`<?xml version="1.0" encoding="UTF-8"?>
<DTE version="1.0">
  <Documento ID="DTE-${tipo}F${folio}">
    <Encabezado>
      <IdDoc>
        <TipoDTE>${tipo}</TipoDTE>
        <Folio>${folio}</Folio>
        <FchEmis>${isoDate(fecha)}</FchEmis>
        ${tipo === 39 ? `<IndMntNeto>2</IndMntNeto>` : ""}
        <IndTraslado>0</IndTraslado>
        <TpoTranCompra>1</TpoTranCompra>
        <TpoTranVenta>1</TpoTranVenta>
        <FmaPago>1</FmaPago>
      </IdDoc>
      <Emisor>
        <RUTEmisor>${formatRutSII(emisor.rut)}</RUTEmisor>
        <RznSoc>${txt(emisor.razonSocial, 100)}</RznSoc>
        <GiroEmis>${txt(emisor.giro, 80)}</GiroEmis>
        ${emisor.telefono ? `<Telefono>${txt(emisor.telefono, 20)}</Telefono>` : ""}
        ${emisor.email ? `<CorreoEmisor>${txt(emisor.email, 80)}</CorreoEmisor>` : ""}
        <DirOrigen>${txt(emisor.direccion, 70)}</DirOrigen>
        <CmnaOrigen>${txt(emisor.comuna, 20)}</CmnaOrigen>
        <CiudadOrigen>${txt(emisor.ciudad, 20)}</CiudadOrigen>
      </Emisor>
      <Receptor>
        <RUTRecep>${formatRutSII(receptor.rut)}</RUTRecep>
        <RznSocRecep>${txt(receptor.razonSocial, 100)}</RznSocRecep>
        ${receptor.giro ? `<GiroRecep>${txt(receptor.giro, 40)}</GiroRecep>` : ""}
        ${receptor.direccion ? `<DirRecep>${txt(receptor.direccion, 70)}</DirRecep>` : ""}
        ${receptor.comuna ? `<CmnaRecep>${txt(receptor.comuna, 20)}</CmnaRecep>` : ""}
        ${receptor.ciudad ? `<CiudadRecep>${txt(receptor.ciudad, 20)}</CiudadRecep>` : ""}
      </Receptor>
      <Totales>
        ${t.neto > 0 ? `<MntNeto>${t.neto}</MntNeto>` : ""}
        ${t.exento > 0 ? `<MntExe>${t.exento}</MntExe>` : ""}
        ${t.neto > 0 ? `<TasaIVA>${TASA_IVA_PCT}</TasaIVA>` : ""}
        ${t.neto > 0 ? `<IVA>${t.iva}</IVA>` : ""}
        <MntTotal>${t.total}</MntTotal>
      </Totales>
    </Encabezado>
    ${detalleXML}${descuentoXML}${referenciaXML}
  </Documento>
</DTE>
<!-- ${TIPO_NOMBRE[tipo]} N° ${folio} | ObraPro Chile | Ambiente: ${process.env.SII_AMBIENTE ?? "certificacion"} -->
<!-- BORRADOR SIN VALIDEZ TRIBUTARIA: faltan CAF, TED, firma digital, envio al SII, acuse y RCV -->`);
}
