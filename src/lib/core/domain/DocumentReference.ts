export type DocumentType = 
  | 'PURCHASE_ORDER'
  | 'INVOICE'
  | 'RECEPTION'
  | 'PAYMENT_CERTIFICATE'
  | 'CONTRACT'
  | 'SUBCONTRACT'
  | 'PAYMENT'
  | 'CREDIT_NOTE'
  | 'DEBIT_NOTE'
  | 'DISPATCH_GUIDE';

/**
 * Permite relacionar de forma trazable documentos del ERP (ej: OC → Recepción → Factura → Pago)
 * sin acoplar fuertemente las entidades entre sí con campos hardcodeados.
 */
export class DocumentReference {
  constructor(
    private readonly _sourceId: string,
    private readonly _sourceType: DocumentType,
    private readonly _targetId: string,
    private readonly _targetType: DocumentType,
    private readonly _createdAt: Date,
    private readonly _metadata?: Record<string, string | number | boolean>
  ) {}

  get sourceId(): string { return this._sourceId; }
  get sourceType(): DocumentType { return this._sourceType; }
  get targetId(): string { return this._targetId; }
  get targetType(): DocumentType { return this._targetType; }
  get createdAt(): Date { return this._createdAt; }
  get metadata(): Record<string, string | number | boolean> | undefined { return this._metadata; }
}
