import { PaymentCertificateId, ProjectId, SubcontractId } from "../value-objects/Ids";
import { Money } from "../value-objects/Money";
import { Percentage } from "../value-objects/Percentage";
import { DocumentNumber } from "../value-objects/DocumentNumber";
import { CommercialStatus } from "../enums/DocumentStatus";

/**
 * Estado de Pago (EDP). Documento contractual de avance.
 * No es una Factura ni una CxC directamente, aunque cuando se aprueba genera una CxC.
 */
export class PaymentCertificate {
  private _status: CommercialStatus;

  constructor(
    private readonly _id: PaymentCertificateId,
    private readonly _projectId: ProjectId,
    private readonly _documentNumber: DocumentNumber,
    private readonly _name: string,
    private readonly _issueDate: Date,
    private readonly _cutoffDate: Date,
    private readonly _grossAmount: Money, // Avance bruto del mes
    private readonly _cumulativeAdvance: Percentage, // % de avance de la obra
    private readonly _retentionGuaranteeRate: Percentage,
    private readonly _retentionGuaranteeAmount: Money,
    private readonly _advanceDiscount: Money, // Descuento de anticipo proporcional
    private readonly _netPayableAmount: Money, // Lo que realmente se debe pagar/cobrar
    status: CommercialStatus,
    private readonly _subcontractId?: SubcontractId // Opcionales al final
  ) {
    this._status = status;
  }

  get id(): PaymentCertificateId { return this._id; }
  get projectId(): ProjectId { return this._projectId; }
  get documentNumber(): DocumentNumber { return this._documentNumber; }
  get name(): string { return this._name; }
  get issueDate(): Date { return this._issueDate; }
  get cutoffDate(): Date { return this._cutoffDate; }
  get subcontractId(): SubcontractId | undefined { return this._subcontractId; }
  get grossAmount(): Money { return this._grossAmount; }
  get cumulativeAdvance(): Percentage { return this._cumulativeAdvance; }
  get retentionGuaranteeRate(): Percentage { return this._retentionGuaranteeRate; }
  get retentionGuaranteeAmount(): Money { return this._retentionGuaranteeAmount; }
  get advanceDiscount(): Money { return this._advanceDiscount; }
  get netPayableAmount(): Money { return this._netPayableAmount; }
  get status(): CommercialStatus { return this._status; }

  public approve(): void {
    if (this._status === CommercialStatus.APROBADO_COMERCIALMENTE || this._status === CommercialStatus.RECHAZADO_COMERCIALMENTE) {
      throw new Error(`Cannot approve a Payment Certificate in status ${this._status}`);
    }
    this._status = CommercialStatus.APROBADO_COMERCIALMENTE;
  }

  public reject(): void {
    if (this._status === CommercialStatus.APROBADO_COMERCIALMENTE) {
       throw new Error(`Cannot reject an already accepted Payment Certificate`);
    }
    this._status = CommercialStatus.RECHAZADO_COMERCIALMENTE;
  }
}
