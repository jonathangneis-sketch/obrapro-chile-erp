import { DomainEvent } from "./DomainEvent";
import { AuditService } from "../audit/AuditService";
import { OutboxService } from "./OutboxService";

type EventHandler<T extends DomainEvent> = (event: T) => Promise<void> | void;

export class EventBus {
  private static instance: EventBus;
  private handlers: Map<string, EventHandler<DomainEvent>[]> = new Map();
  
  private auditService?: AuditService;
  private outboxService?: OutboxService;

  private constructor() {}

  public static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus();
    }
    return EventBus.instance;
  }

  public setServices(auditService: AuditService, outboxService: OutboxService) {
    this.auditService = auditService;
    this.outboxService = outboxService;
  }

  public subscribe<T extends DomainEvent>(eventType: string, handler: EventHandler<T>): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push((event) => handler(event as T));
  }

  public async publish(event: DomainEvent): Promise<void> {
    console.log(`[EventBus] Publicando evento: ${event.eventType} (${event.eventId})`);
    
    // 1. Audit Event
    if (this.auditService) {
      await this.auditService.logEvent(event);
    }
    
    // 2. Save to Outbox (for eventual consistency)
    if (this.outboxService) {
      await this.outboxService.saveEvent(event);
    }

    // 3. Dispatch to Handlers
    const eventHandlers = this.handlers.get(event.eventType) || [];
    await Promise.all(eventHandlers.map(handler => handler(event)));
  }
}
