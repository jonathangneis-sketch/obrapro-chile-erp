/**
 * Libro de Compras y Libro de Ventas — VIEW calculado
 *
 * NO es una colección de Firestore. Se calcula al vuelo desde las facturas,
 * notas de crédito/débito y estados de pago ya existentes. Es el equivalente
 * a los Libros de Compras (tipo 30 SII) y Ventas (tipo 33 SII) electrónicos,
 * en el formato que el SII espera para el F29 y la declaración de IVA.
 *
 * Fuentes:
 *   - COMPRAS: `Gasto[]` (colección `proyectos/{id}/gastos`) + facturas
 *     recibidas (colección `finanzas_facturacion`, tipo "Recibida*")
 *   - VENTAS: `EstadoDePago[]` facturados (colección
 *     `proyectos/{id}/estados_de_pago`) + facturas emitidas
 *   - NOTAS: `NotaDTE[]` (colección `finanzas_notas_dte`) — DTE 61 (crédito)
 *     y DTE 56 (débito). Afectan el libro en que aparece la factura original.
 *
 * Regulación: Art. 59 DL 825, Art. 74-76 Reglamento IVA. Los libros deben
 * estar al día y disponibles para fiscalización del SII.
 */

import type {
  Gasto,
  EstadoDePago,
  NotaDTE,
  LineaLibro,
  LibroResumen,
  TipoMovimientoLibro,
} from "@/types/finanzas";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import { IVA_DIVISOR_BRUTO } from "@/lib/kernel/constants/tributario";

// ── Helpers ─────────────────────────────────────────────────────────────────

function perteneceAPeriodo(fechaISO: string, periodo: string): boolean {
  return fechaISO.startsWith(periodo); // "2026-07-15".startsWith("2026-07")
}

/**
 * DTE sin folio confirmado (emitiendo/error) o rechazado por el SII: no es un
 * documento tributario válido y no entra a los libros. Un documento manual
 * (sin `estadoDTE`) sí cuenta.
 */
export function dteNoValido(estadoDTE: string | undefined): boolean {
  return estadoDTE === "emitiendo" || estadoDTE === "error" || estadoDTE === "rechazado";
}

/**
 * Solo la factura electrónica afecta (DTE 33) da derecho a crédito fiscal
 * (Art. 23 DL 825). Boletas, vouchers, boletas de honorarios, facturas exentas
 * y "otro" no: su IVA (si quedó registrado por error) no se usa como crédito.
 */
export function documentoDaCreditoIva(tipoDocumento: Gasto["tipoDocumento"]): boolean {
  return tipoDocumento === "factura_electronica";
}

export function ivaCreditoDeGasto(gasto: Pick<Gasto, "tipoDocumento" | "montoIva">): number {
  return documentoDaCreditoIva(gasto.tipoDocumento) ? gasto.montoIva || 0 : 0;
}

function tipoDocumentoDeGasto(gasto: Gasto): TipoMovimientoLibro {
  switch (gasto.tipoDocumento) {
    case "factura_electronica":
    case "factura_exenta":
      return "factura";
    case "boleta":
    case "boleta_honorarios":
      return "boleta";
    default:
      return "factura";
  }
}

// ── Builder principal ───────────────────────────────────────────────────────

/**
 * Genera el Libro de Compras para un periodo mensual (YYYY-MM).
 *
 * Las compras vienen de dos fuentes que NO se solapan:
 *   1. Gastos de proyecto (`Gasto[]`): facturas recibidas registradas contra
 *      el presupuesto de un proyecto específico.
 *   2. Facturas recibidas de org (`FacturaFinanzas[]`): CxP a nivel de
 *      organización (servicios generales, arriendos, etc.).
 *
 * Las notas de crédito recibidas restan; las de débito recibidas suman.
 */
export function buildLibroCompras(
  periodo: string,
  gastos: Gasto[],
  facturasRecibidas: FacturaFinanzas[],
  notasDTE: NotaDTE[],
): LibroResumen {
  const lineas: LineaLibro[] = [];

  // ── Gastos de proyecto ──────────────────────────────────────────────────
  for (const g of gastos) {
    if (!perteneceAPeriodo(g.fechaEmision, periodo)) continue;
    lineas.push({
      documentoId: g.id,
      tipoDocumento: tipoDocumentoDeGasto(g),
      folio: g.numeroDocumento,
      fechaEmision: g.fechaEmision,
      rutContraparte: g.rutProveedor,
      razonSocial: g.razonSocial,
      montoExento: 0, // Los gastos no traen exento separado
      montoNeto: g.montoNeto,
      montoIva: ivaCreditoDeGasto(g),
      montoTotal: g.montoTotal,
      esAnulacion: false,
    });
  }

  // ── Facturas recibidas de org (que NO sean de gasto de proyecto) ────────
  for (const f of facturasRecibidas) {
    if (!perteneceAPeriodo(f.fechaEmision, periodo)) continue;
    if (f.estado === "Anulada") continue;
    // Solo facturas reales: las CxP provisorias de recepción y las de nómina
    // (sueldos, Previred) no son documentos tributarios ni dan crédito fiscal.
    if (f.origen === "recepcion_oc" || f.origen === "nomina") continue;
    // Registros anteriores a la marca `origen`: se reconocen por su prefijo.
    if (/^(LIQ|PREV|REC)-/.test(f.numeroFactura)) continue;
    lineas.push({
      documentoId: f.id,
      tipoDocumento: "factura",
      folio: f.numeroFactura,
      fechaEmision: f.fechaEmision,
      rutContraparte: "", // Las facturas de org no siempre traen RUT
      razonSocial: f.entidad,
      montoExento: 0,
      montoNeto: Math.round(f.monto / IVA_DIVISOR_BRUTO), // Estimación: monto incluye IVA
      montoIva: Math.round(f.monto - f.monto / IVA_DIVISOR_BRUTO),
      montoTotal: f.monto,
      esAnulacion: false,
    });
  }

  // ── Notas de crédito/débito del periodo ─────────────────────────────────
  for (const n of notasDTE) {
    if (!perteneceAPeriodo(n.fechaEmision, periodo)) continue;
    if (n.estado === "anulada") continue;
    // Mismo criterio que las facturas emitidas: una nota sin folio confirmado
    // (emitiendo/error) o rechazada por el SII no es un documento válido.
    if (dteNoValido(n.estadoDTE)) continue;
    if (n.ambito !== "compras") continue;
    lineas.push({
      documentoId: n.id,
      tipoDocumento: n.tipo === "nota_credito" ? "nota_credito" : "nota_debito",
      folio: n.folio,
      fechaEmision: n.fechaEmision,
      rutContraparte: n.rutEntidad,
      razonSocial: n.razonSocial,
      montoExento: 0,
      montoNeto: n.montoNeto,
      montoIva: n.montoIva,
      montoTotal: n.montoTotal,
      esAnulacion: n.tipo === "nota_credito",
    });
  }

  // ── Ordenar por fecha de emisión ────────────────────────────────────────
  lineas.sort((a, b) => a.fechaEmision.localeCompare(b.fechaEmision));

  // ── Totales ─────────────────────────────────────────────────────────────
  let totalExento = 0;
  let totalNeto = 0;
  let totalIva = 0;
  let totalGeneral = 0;

  for (const l of lineas) {
    const signo = l.esAnulacion ? -1 : 1;
    totalExento += l.montoExento * signo;
    totalNeto += l.montoNeto * signo;
    totalIva += l.montoIva * signo;
    totalGeneral += l.montoTotal * signo;
  }

  return {
    tipo: "compras",
    periodo,
    lineas,
    totalExento,
    totalNeto,
    totalIva,
    totalGeneral,
    cantidadDocumentos: lineas.length,
  };
}

/**
 * Genera el Libro de Ventas para un periodo mensual (YYYY-MM).
 *
 * Las ventas vienen de:
 *   1. Estados de Pago facturados (`EstadoDePago[]`): la línea principal de
 *      ingresos en construcción — cada EDP facturado genera una línea, salvo
 *      que ya tenga su factura de venta en (2) (no se cuenta dos veces).
 *   2. Facturas emitidas de org (`FacturaFinanzas[]`): las de un EDP
 *      (`origen: "edp"`) y las ventas directas no asociadas a un EDP (poco
 *      frecuente en construcción, pero posible).
 *
 * Las notas de crédito emitidas restan del libro; las de débito suman.
 */
export function buildLibroVentas(
  periodo: string,
  edps: EstadoDePago[],
  facturasEmitidas: FacturaFinanzas[],
  notasDTE: NotaDTE[],
): LibroResumen {
  const lineas: LineaLibro[] = [];

  // Un EDP facturado desde ObraPro («Facturar») deja además una factura de
  // venta (`origen: "edp"`, `edpId`) en finanzas_facturacion. Esa factura es el
  // documento tributario —lleva el estado del DTE, el folio y su fecha— y
  // reemplaza a la línea del EDP: contar las dos duplicaba el IVA débito (un
  // EDP de $100.000 netos daba IVA 38.000 en vez de 19.000). El conjunto se
  // arma con TODAS las facturas recibidas (no solo las del período): si la
  // factura cae en otro mes, el EDP tampoco debe contarse en el suyo. Si el
  // DTE de esa factura fue rechazado o anulada, la venta no está documentada y
  // no cuenta en ninguna de las dos formas.
  const edpIdsConFactura = new Set<string>();
  for (const f of facturasEmitidas) {
    if (f.origen === "edp" && f.edpId) edpIdsConFactura.add(f.edpId);
  }

  // ── EDPs facturados del periodo ─────────────────────────────────────────
  for (const e of edps) {
    if (!perteneceAPeriodo(e.fechaEmision, periodo)) continue;
    if (!e.facturado) continue; // Solo los facturados entran al libro de ventas
    if (edpIdsConFactura.has(e.id)) continue; // ya cuenta como factura (abajo)
    lineas.push({
      documentoId: e.id,
      tipoDocumento: "factura",
      folio: e.folioFacturaVenta ?? e.numeroEdp,
      fechaEmision: e.fechaEmision,
      rutContraparte: "", // El mandante no siempre está en el EDP
      razonSocial: e.nombreCorto || `EDP N° ${e.numeroEdp}`,
      montoExento: 0,
      montoNeto: e.montoNetoCobrado,
      montoIva: e.montoIvaCobrado,
      montoTotal: e.montoTotalCobrado,
      esAnulacion: false,
    });
  }

  // ── Facturas emitidas de org ────────────────────────────────────────────
  for (const f of facturasEmitidas) {
    if (!perteneceAPeriodo(f.fechaEmision, periodo)) continue;
    if (f.estado === "Anulada") continue;
    // DTE sin folio confirmado (emitiendo/error) o rechazado por el SII: no es
    // un documento tributario válido, no entra al libro.
    if (dteNoValido(f.estadoDTE)) continue;
    // Factura exenta (DTE 34, emitida por el proveedor externo): todo el monto
    // es exento; no se estima neto ni IVA.
    const exenta = f.tipoDTE === 34;
    lineas.push({
      documentoId: f.id,
      tipoDocumento: "factura",
      folio: f.numeroFactura,
      fechaEmision: f.fechaEmision,
      rutContraparte: f.receptorDTE?.rut ?? "",
      razonSocial: f.entidad,
      montoExento: exenta ? f.monto : 0,
      montoNeto: exenta ? 0 : Math.round(f.monto / IVA_DIVISOR_BRUTO),
      montoIva: exenta ? 0 : Math.round(f.monto - f.monto / IVA_DIVISOR_BRUTO),
      montoTotal: f.monto,
      esAnulacion: false,
    });
  }

  // ── Notas de crédito/débito del periodo ─────────────────────────────────
  for (const n of notasDTE) {
    if (!perteneceAPeriodo(n.fechaEmision, periodo)) continue;
    if (n.estado === "anulada") continue;
    if (dteNoValido(n.estadoDTE)) continue;
    if (n.ambito !== "ventas") continue;
    lineas.push({
      documentoId: n.id,
      tipoDocumento: n.tipo === "nota_credito" ? "nota_credito" : "nota_debito",
      folio: n.folio,
      fechaEmision: n.fechaEmision,
      rutContraparte: n.rutEntidad,
      razonSocial: n.razonSocial,
      montoExento: 0,
      montoNeto: n.montoNeto,
      montoIva: n.montoIva,
      montoTotal: n.montoTotal,
      esAnulacion: n.tipo === "nota_credito",
    });
  }

  // ── Ordenar por fecha de emisión ────────────────────────────────────────
  lineas.sort((a, b) => a.fechaEmision.localeCompare(b.fechaEmision));

  // ── Totales ─────────────────────────────────────────────────────────────
  let totalExento = 0;
  let totalNeto = 0;
  let totalIva = 0;
  let totalGeneral = 0;

  for (const l of lineas) {
    const signo = l.esAnulacion ? -1 : 1;
    totalExento += l.montoExento * signo;
    totalNeto += l.montoNeto * signo;
    totalIva += l.montoIva * signo;
    totalGeneral += l.montoTotal * signo;
  }

  return {
    tipo: "ventas",
    periodo,
    lineas,
    totalExento,
    totalNeto,
    totalIva,
    totalGeneral,
    cantidadDocumentos: lineas.length,
  };
}
