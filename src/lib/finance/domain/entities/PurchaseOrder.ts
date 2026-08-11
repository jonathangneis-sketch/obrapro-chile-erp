import { PurchaseOrderId, ProviderId } from "../value-objects/Ids";
import { Money } from "../value-objects/Money";
import { PurchaseOrderStatus } from "../enums/PaymentStatus";
import { FinancialAllocation } from "../allocations/FinancialAllocation";

export class PurchaseOrder {
  private _status: PurchaseOrderStatus;
  
  constructor(
    private readonly _id: PurchaseOrderId,
    private readonly _providerId: ProviderId,
    private readonly _totalAmount: Money,
    status: PurchaseOrderStatus,
    private readonly _allocations: FinancialAllocation[]
  ) {
    this._status = status;
  }

  get id(): PurchaseOrderId { return this._id; }
  get providerId(): ProviderId { return this._providerId; }
  get totalAmount(): Money { return this._totalAmount; }
  get status(): PurchaseOrderStatus { return this._status; }
  get allocations(): ReadonlyArray<FinancialAllocation> { return this._allocations; }

  /**
   * Solo el Costo Comprometido se asume desde una OC Aprobada.
   */
  get isCommitted(): boolean {
    return [
      PurchaseOrderStatus.APROBADA, 
      PurchaseOrderStatus.PARCIALMENTE_RECEPCIONADA, 
      PurchaseOrderStatus.RECEPCIONADA,
      PurchaseOrderStatus.CERRADA
    ].includes(this._status);
  }

  public approve(): void {
    if (this._status !== PurchaseOrderStatus.BORRADOR && this._status !== PurchaseOrderStatus.EN_REVISION) {
      throw new Error(`Cannot approve PurchaseOrder in status ${this._status}`);
    }
    this._status = PurchaseOrderStatus.APROBADA;
  }

  public receivePartial(): void {
    if (!this.isCommitted && this._status !== PurchaseOrderStatus.APROBADA) {
      throw new Error(`Cannot receive PurchaseOrder in status ${this._status}`);
    }
    this._status = PurchaseOrderStatus.PARCIALMENTE_RECEPCIONADA;
  }

  public receiveFull(): void {
    if (!this.isCommitted && this._status !== PurchaseOrderStatus.APROBADA) {
      throw new Error(`Cannot receive PurchaseOrder in status ${this._status}`);
    }
    this._status = PurchaseOrderStatus.RECEPCIONADA;
  }

  public cancel(): void {
    if (this._status === PurchaseOrderStatus.RECEPCIONADA || this._status === PurchaseOrderStatus.CERRADA) {
      throw new Error(`Cannot cancel a closed or fully received PurchaseOrder`);
    }
    this._status = PurchaseOrderStatus.ANULADA;
  }
}
