import { DomainEvent } from "./DomainEvent";

export interface OutboxService {
  saveEvent(event: DomainEvent): Promise<void>;
  getPendingEvents(): Promise<DomainEvent[]>;
  markAsProcessed(eventId: string): Promise<void>;
}

export class LocalOutboxService implements OutboxService {
  private pendingEvents: DomainEvent[] = [];

  public async saveEvent(event: DomainEvent): Promise<void> {
    this.pendingEvents.push(event);
    console.log("[LocalOutboxService] Event saved to outbox:", event.eventId);
  }

  public async getPendingEvents(): Promise<DomainEvent[]> {
    return [...this.pendingEvents];
  }

  public async markAsProcessed(eventId: string): Promise<void> {
    this.pendingEvents = this.pendingEvents.filter(e => e.eventId !== eventId);
    console.log("[LocalOutboxService] Event marked as processed:", eventId);
  }
}
