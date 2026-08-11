import { DomainEvent } from "./DomainEvent";
import { InvoiceId, PurchaseOrderId, ProjectId, OrganizationId, PaymentCertificateId } from "../../finance/domain/value-objects/Ids";

// 1. OCURRE CUANDO SE APRUEBA UNA OC
export class PurchaseOrderApprovedEvent implements DomainEvent<{ purchaseOrderId: string; totalAmount: number; projectId: string }> {
  public readonly eventType = "PurchaseOrder.Approved";
  public readonly occurredAt = new Date();
  public readonly eventId = crypto.randomUUID();
  public readonly aggregateType = "PurchaseOrder";
  public readonly version = 1;
  public readonly payload: { purchaseOrderId: string; totalAmount: number; projectId: string };

  constructor(
    public readonly organizationId: OrganizationId,
    public readonly projectId: ProjectId,
    public readonly aggregateId: PurchaseOrderId,
    public readonly totalAmount: number,
    public readonly causationId: string,
    public readonly actorId: string,
    public readonly correlationId?: string
  ) {
    this.payload = { purchaseOrderId: aggregateId, totalAmount, projectId };
  }
}

// 2. OCURRE CUANDO SE INGRESA/RECIBE UNA FACTURA (DTE)
export class InvoiceReceivedEvent implements DomainEvent<{ invoiceId: string; relatedPurchaseOrderId?: string; netAmount: number; taxAmount: number; projectId: string }> {
  public readonly eventType = "Invoice.Received";
  public readonly occurredAt = new Date();
  public readonly eventId = crypto.randomUUID();
  public readonly aggregateType = "Invoice";
  public readonly version = 1;
  public readonly payload: { invoiceId: string; relatedPurchaseOrderId?: string; netAmount: number; taxAmount: number; projectId: string };

  constructor(
    public readonly organizationId: OrganizationId,
    public readonly aggregateId: InvoiceId,
    public readonly relatedPurchaseOrderId: PurchaseOrderId | undefined,
    public readonly projectId: ProjectId,
    public readonly netAmount: number,
    public readonly taxAmount: number,
    public readonly causationId: string,
    public readonly actorId: string,
    public readonly correlationId?: string
  ) {
    this.payload = { invoiceId: aggregateId, relatedPurchaseOrderId, netAmount, taxAmount, projectId };
  }
}

// 3. OCURRE CUANDO EL MANDANTE APRUEBA EL ESTADO DE PAGO
export class PaymentCertificateApprovedEvent implements DomainEvent<{ paymentCertificateId: string; netPayableAmount: number; projectId: string }> {
  public readonly eventType = "PaymentCertificate.Approved";
  public readonly occurredAt = new Date();
  public readonly eventId = crypto.randomUUID();
  public readonly aggregateType = "PaymentCertificate";
  public readonly version = 1;
  public readonly payload: { paymentCertificateId: string; netPayableAmount: number; projectId: string };

  constructor(
    public readonly organizationId: OrganizationId,
    public readonly projectId: ProjectId,
    public readonly aggregateId: PaymentCertificateId,
    public readonly netPayableAmount: number,
    public readonly causationId: string,
    public readonly actorId: string,
    public readonly correlationId?: string
  ) {
    this.payload = { paymentCertificateId: aggregateId, netPayableAmount, projectId };
  }
}
