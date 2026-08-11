import { UserId } from "../value-objects/Ids";
import { Money } from "../value-objects/Money";

/**
 * Representa la vinculación entre un movimiento real del banco y una obligación/derecho financiero.
 * Permite trazabilidad completa.
 */
export class Reconciliation {
  constructor(
    public readonly id: string,
    public readonly bankTransactionId: string,
    public readonly sourceDocumentId: string, // Puede ser un PayableId o ReceivableId
    public readonly sourceDocumentType: 'PAYABLE' | 'RECEIVABLE',
    public readonly reconciledAmount: Money,
    public readonly dateReconciled: Date,
    public readonly reconciledBy: UserId
  ) {}
}
