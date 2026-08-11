import { FacturaFinanzas } from "../../../repositories/FinanzasRepository";
import { Gasto } from "@/types/finanzas";
import { Invoice } from "../../domain/entities/Invoice";
import { ActualCost } from "../../domain/entities/Cost";
import { Money } from "../../domain/value-objects/Money";
import { TaxAmount } from "../../domain/value-objects/TaxAmount";
import { Percentage } from "../../domain/value-objects/Percentage";
import { DocumentNumber } from "../../domain/value-objects/DocumentNumber";
import { RUT } from "../../domain/value-objects/Ids";
import { IvaRule } from "../../../compliance/chile/tributario/IvaRule";
import { DTEStatusSII, CommercialStatus } from "../../domain/enums/DocumentStatus";
import { PaymentStatus } from "../../domain/enums/PaymentStatus";

export class FirestoreAdapter {
  /**
   * Adapta una FacturaFinanzas (modelo legado de Firestore) a un Invoice (Domain Model rico).
   */
  public static facturaFinanzasToInvoice(legacy: FacturaFinanzas): Invoice {
    const isEmitida = legacy.tipo.toLowerCase().includes('emitida');
    const type = isEmitida ? 'EMITIDA_VENTA' : 'RECIBIDA_COMPRA';

    // Determinar el status comercial
    let commercialStatus = CommercialStatus.EMITIDO;
    let paymentStatus = PaymentStatus.PENDIENTE;

    if (legacy.estado === 'Pagada') {
      paymentStatus = PaymentStatus.PAGADO_TOTAL;
    } else if (legacy.estado === 'Anulada') {
      commercialStatus = CommercialStatus.ANULADO;
    }

    // Calcular montos asumiendo que monto = neto y sumamos IVA
    const netAmount = new Money(legacy.monto, 'CLP');
    const ivaRule = new IvaRule();
    const taxAmount = new TaxAmount(netAmount, new Percentage(ivaRule.rate * 100), 'IVA');
    const exemptAmount = new Money(0, 'CLP');

    return new Invoice(
      legacy.id,
      legacy.organizationId,
      type,
      33, // asume factura electronica por defecto
      new DocumentNumber(legacy.numeroFactura),
      new RUT(isEmitida ? '11111111-1' : '22222222-2'), // Mock RUT
      new RUT(isEmitida ? '22222222-2' : '11111111-1'), // Mock RUT
      isEmitida ? 'Mi Empresa' : legacy.entidad,
      isEmitida ? legacy.entidad : 'Mi Empresa',
      new Date(legacy.fechaEmision),
      new Date(legacy.fechaVencimiento || legacy.fechaEmision),
      netAmount,
      taxAmount,
      exemptAmount,
      DTEStatusSII.ACEPTADO, // Asumimos aceptado en el SII si ya estaba en el legacy
      commercialStatus,
      paymentStatus,
      []
    );
  }

  /**
   * Adapta un Gasto a un ActualCost
   */
  public static gastoToActualCost(gasto: Gasto): ActualCost {
    return new ActualCost(
      gasto.id,
      gasto.projectId,
      undefined, 
      new Money(gasto.montoNeto, 'CLP')
    );
  }
}
