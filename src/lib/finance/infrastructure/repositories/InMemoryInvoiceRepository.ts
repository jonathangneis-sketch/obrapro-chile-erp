import { InvoiceRepository } from "../../domain/repositories/InvoiceRepository";
import { Invoice } from "../../domain/entities/Invoice";
import { InvoiceId, OrganizationId } from "../../domain/value-objects/Ids";
import { CommercialStatus } from "../../domain/enums/DocumentStatus";

export class InMemoryInvoiceRepository implements InvoiceRepository {
  private items: Map<string, Invoice> = new Map();

  async findById(id: InvoiceId): Promise<Invoice | null> {
    return this.items.get(id) || null;
  }

  async findByOrganization(organizationId: OrganizationId): Promise<Invoice[]> {
    return Array.from(this.items.values()).filter(i => i.organizationId === organizationId);
  }

  async findByStatus(organizationId: OrganizationId, commercialStatus: CommercialStatus): Promise<Invoice[]> {
    return Array.from(this.items.values()).filter(i => 
      i.organizationId === organizationId && i.commercialStatus === commercialStatus
    );
  }

  async save(invoice: Invoice): Promise<void> {
    this.items.set(invoice.id, invoice);
  }
}
