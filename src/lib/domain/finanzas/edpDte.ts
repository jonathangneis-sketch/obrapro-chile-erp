/**
 * OBRAPRO CHILE — Dominio Financiero: Generación de Borrador DTE desde EDP
 *
 * Transforma un Estado de Pago (EDP) aprobado por el mandante en un borrador
 * de documento tributario electrónico (DTE 33 Factura Afecta o DTE 34 Exenta).
 *
 * Reglas de negocio:
 * 1. Solo un EDP aprobado por el mandante o listo para facturar puede originar un DTE.
 * 2. El RUT, razón social, giro, dirección y comuna del mandante son obligatorios para DTE SII.
 * 3. Si el EDP incluye líneas de partida, se desglosan en las líneas del DTE; de lo contrario,
 *    se consolida como una línea de cobro de avance del período.
 * 4. La retención de garantía (Ley / Contrato de Obra, ej. 5% o 10%) queda explícitamente
 *    documentada en la glosa y metadatos sin alterar la base imponible del IVA.
 * 5. La fecha de vencimiento por defecto respeta la Ley 21.131 (30 días corridos).
 * 6. Clave de idempotencia determinística para evitar doble facturación en SII.
 */

import type { EstadoDePago } from "@/types/finanzas";
import { formatCLP } from "@/lib/formato";
import { calcularMontosEdp } from "@/lib/domain/finanzas/calcularMontosEdp";
import { fechaISOChile } from "@/lib/utils/fechaChile";

export interface ReceptorMandanteInput {
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
  comuna: string;
  ciudad?: string;
  email?: string;
}

export interface LineaBorradorDTE {
  nombre: string;
  descripcion?: string;
  cantidad: number;
  unidad: string;
  precioUnitario: number;
  exenta: boolean;
  total: number;
}

export interface BorradorDteEdp {
  claveIdempotencia: string;
  tipoDocumento: 33 | 34;
  afecta: boolean;
  montoNeto: number;
  montoExento: number;
  montoIva: number;
  montoTotal: number;
  montoRetencionGarantia: number;
  montoLiquidoCobro: number;
  fechaEmision: string; // YYYY-MM-DD
  fechaVencimiento: string; // YYYY-MM-DD
  descripcion: string;
  entidad: string;
  receptor: {
    rut: string;
    razonSocial: string;
    giro: string;
    direccion: string;
    comuna: string;
    ciudad?: string;
    email?: string;
  };
  lineas: LineaBorradorDTE[];
  referenciaEdp: {
    edpId: string;
    numeroEdp: number;
    nombreCorto: string;
    projectId: string;
    avancePct: number;
    porcentajeRetencion: number;
  };
}

export interface GenerarBorradorDteParams {
  edp: EstadoDePago;
  mandante: ReceptorMandanteInput;
  afecta?: boolean; // true = DTE 33 (defecto), false = DTE 34
  fechaEmision?: string; // YYYY-MM-DD
  fechaVencimiento?: string; // YYYY-MM-DD
}

/**
 * ¿El EDP se cobró con IVA? Lo decide el IVA que quedó guardado al crearlo
 * (`montoIvaCobrado`): > 0 = afecto, 0 = exento. `null` en EDP antiguos sin
 * ese campo (no hay con qué comparar).
 */
export function edpCobraIva(edp: Pick<EstadoDePago, "montoIvaCobrado">): boolean | null {
  const iva = edp.montoIvaCobrado;
  if (typeof iva !== "number" || !Number.isFinite(iva)) return null;
  return iva > 0;
}

/**
 * Mensaje de error cuando el tipo de factura pedido no calza con el IVA del
 * EDP, o `null` si calza (o si el EDP es antiguo y no trae su IVA). Facturar
 * exento un EDP cobrado con IVA (o al revés) dejaba un total de factura
 * distinto del líquido que el EDP le cobra al mandante.
 */
export function errorTipoFacturaEdp(
  edp: Pick<EstadoDePago, "montoIvaCobrado">,
  afecta: boolean,
): string | null {
  const cobraIva = edpCobraIva(edp);
  if (cobraIva === null || cobraIva === afecta) return null;
  return cobraIva
    ? "Este estado de pago se cobró con IVA: debe facturarse como Factura Afecta (DTE 33). Para facturarlo exento, corrige primero el EDP."
    : "Este estado de pago se cobró sin IVA: debe facturarse como Factura Exenta (DTE 34). Para facturarlo afecto, corrige primero el EDP.";
}

function sumarDias(fechaStr: string, dias: number): string {
  const d = new Date(fechaStr + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/**
 * Genera el borrador canónico de Factura Electrónica (DTE) a partir de un EDP aprobado.
 */
export function generarBorradorDteDesdeEdp({
  edp,
  mandante,
  afecta = true,
  fechaEmision,
  fechaVencimiento,
}: GenerarBorradorDteParams): BorradorDteEdp {
  if (!edp.id) {
    throw new Error("El EDP debe tener un identificador válido.");
  }
  if (!mandante.rut?.trim()) {
    throw new Error("El RUT del mandante es obligatorio para emitir la factura.");
  }
  if (!mandante.razonSocial?.trim()) {
    throw new Error("La razón social del mandante es obligatoria.");
  }
  if (!mandante.giro?.trim()) {
    throw new Error("El giro del mandante es obligatorio ante el SII.");
  }
  if (!mandante.direccion?.trim() || !mandante.comuna?.trim()) {
    throw new Error("La dirección y comuna del mandante son obligatorias ante el SII.");
  }

  const hoy = fechaEmision || fechaISOChile();
  const vencimiento = fechaVencimiento || sumarDias(hoy, 30);

  const netoCobrado = Math.round(edp.montoNetoCobrado || edp.montoTotalBruto || 0);
  const pctRetencion = edp.porcentajeRetencionGarantia || 0;
  const calc = calcularMontosEdp(netoCobrado, edp.porcentajeRetencionGarantia, afecta);
  const ivaCobrado = calc.iva;
  const totalFactura = calc.total;
  // Retención 0 legítima se respeta; solo EDP legacy sin campo (undefined/null) se recalcula.
  const montoRetencion = edp.montoRetencionGarantia ?? calc.retencion;
  // El líquido guardado en el EDP solo vale si se calculó con el mismo IVA de
  // esta factura (o si el EDP es antiguo y no guardó su IVA); si no, se
  // recalcula desde la factura (nunca un líquido mayor que el total facturado).
  const ivaEdp = edpCobraIva(edp);
  const montoLiquido =
    (ivaEdp === null || ivaEdp === afecta) && edp.montoLiquidoAPagar
      ? edp.montoLiquidoAPagar
      : totalFactura - montoRetencion;

  // Construir líneas del DTE
  const lineas: LineaBorradorDTE[] = [];

  if (Array.isArray(edp.lineas) && edp.lineas.length > 0) {
    for (const l of edp.lineas) {
      const cant = Number(l.cantidadEjecutadaPeriodo ?? l.cantidadAcumulada ?? 1);
      const pu = Number(l.precioUnitario ?? l.montoCobrarPeriodo ?? 0);
      const subtotal = Math.round(cant * pu);
      lineas.push({
        nombre: l.descripcionPartida || l.codigoPartida || "Partida de obra",
        descripcion: l.codigoPartida ? `Partida ${l.codigoPartida}` : undefined,
        cantidad: cant > 0 ? cant : 1,
        unidad: l.unidad || "GL",
        precioUnitario: pu,
        exenta: !afecta,
        total: subtotal,
      });
    }
    // El avance se cobra a precio: la parte proporcional del cierre va en
    // líneas propias para que la suma de líneas cuadre con el neto facturado.
    const v = edp.valorizacion;
    if (v) {
      const recargos: Array<[string, number]> = [
        ["Costos indirectos de obra", v.costosIndirectos],
        ["Gastos generales", v.gastosGenerales],
        ["Imprevistos", v.imprevistos],
        ["Utilidad", v.utilidad],
      ];
      for (const [nombre, monto] of recargos) {
        if (monto > 0) {
          lineas.push({
            nombre,
            descripcion: `Proporcional al avance del EDP N° ${edp.numeroEdp}`,
            cantidad: 1,
            unidad: "GL",
            precioUnitario: monto,
            exenta: !afecta,
            total: monto,
          });
        }
      }
    }
  } else {
    // Línea única representativa del avance del EDP
    const glosaRetencion = pctRetencion > 0 ? ` (Retención garantía contractual: ${pctRetencion}%)` : "";
    lineas.push({
      nombre: `EDP N° ${edp.numeroEdp} - ${edp.nombreCorto || "Avance de Obra"}`,
      descripcion: `Avance acumulado ${edp.porcentajeAvanceAcumulado}%${glosaRetencion}`,
      cantidad: 1,
      unidad: "GL",
      precioUnitario: netoCobrado,
      exenta: !afecta,
      total: netoCobrado,
    });
  }

  const descripcionFactura = `EDP N° ${edp.numeroEdp} - ${edp.nombreCorto || "Avance de obra"}${
    pctRetencion > 0 ? ` [Ret. ${pctRetencion}%: ${formatCLP(montoRetencion)}]` : ""
  }`;

  const claveIdempotencia = `edp_${edp.projectId}_${edp.id}`.slice(0, 64);

  return {
    claveIdempotencia,
    tipoDocumento: afecta ? 33 : 34,
    afecta,
    montoNeto: afecta ? netoCobrado : 0,
    montoExento: afecta ? 0 : netoCobrado,
    montoIva: ivaCobrado,
    montoTotal: totalFactura,
    montoRetencionGarantia: montoRetencion,
    montoLiquidoCobro: montoLiquido,
    fechaEmision: hoy,
    fechaVencimiento: vencimiento,
    descripcion: descripcionFactura.slice(0, 80),
    entidad: mandante.razonSocial.trim(),
    receptor: {
      rut: mandante.rut.trim(),
      razonSocial: mandante.razonSocial.trim(),
      giro: mandante.giro.trim(),
      direccion: mandante.direccion.trim(),
      comuna: mandante.comuna.trim(),
      ciudad: mandante.ciudad?.trim(),
      email: mandante.email?.trim(),
    },
    lineas,
    referenciaEdp: {
      edpId: edp.id,
      numeroEdp: edp.numeroEdp,
      nombreCorto: edp.nombreCorto,
      projectId: edp.projectId,
      avancePct: edp.porcentajeAvanceAcumulado,
      porcentajeRetencion: pctRetencion,
    },
  };
}
