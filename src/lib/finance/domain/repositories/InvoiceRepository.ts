import { Invoice } from "../entities/Invoice";
import { InvoiceId, OrganizationId } from "../value-objects/Ids";
import { DTEStatusSII, CommercialStatus } from "../enums/DocumentStatus";

export interface InvoiceRepository {
  findById(id: InvoiceId): Promise<Invoice | null>;
  findByOrganization(organizationId: OrganizationId): Promise<Invoice[]>;
  findByStatus(organizationId: OrganizationId, commercialStatus: CommercialStatus): Promise<Invoice[]>;
  save(invoice: Invoice): Promise<void>;
}
