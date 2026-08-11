import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventBus } from '../lib/core/events/EventBus';
import { DomainEvent } from '../lib/core/events/DomainEvent';
import { AuditService } from '../lib/core/audit/AuditService';
import { OutboxService } from '../lib/core/events/OutboxService';

class MockAuditService implements AuditService {
  async logEvent(event: DomainEvent): Promise<void> {}
  async getEventsByAggregate(aggregateId: string): Promise<DomainEvent[]> { return []; }
}

class MockOutboxService implements OutboxService {
  async saveEvent(event: DomainEvent): Promise<void> {}
  async getPendingEvents(): Promise<DomainEvent[]> { return []; }
  async markAsProcessed(eventId: string): Promise<void> {}
}

const mockEvent: DomainEvent = {
  eventId: 'test-event-1',
  eventType: 'Test.Event',
  occurredAt: new Date(),
  actorId: 'user-1',
  causationId: 'cmd-1',
  aggregateId: 'agg-1',
  aggregateType: 'TestAggregate',
  version: 1,
  payload: { data: 'test' }
};

describe('EventBus Core', () => {
  let eventBus: EventBus;
  let auditService: MockAuditService;
  let outboxService: MockOutboxService;

  beforeEach(() => {
    // Reset singleton para tests instanciando uno nuevo de forma hacky 
    // pero EventBus usa un private constructor.
    // Usaremos cast a any para resetearlo.
    (EventBus as any).instance = undefined;
    eventBus = EventBus.getInstance();
    
    auditService = new MockAuditService();
    outboxService = new MockOutboxService();
    
    eventBus.setServices(auditService, outboxService);
  });

  it('debería ser un singleton', () => {
    const instance1 = EventBus.getInstance();
    const instance2 = EventBus.getInstance();
    expect(instance1).toBe(instance2);
  });

  it('debería registrar el evento en AuditService y OutboxService al publicar', async () => {
    const auditSpy = vi.spyOn(auditService, 'logEvent');
    const outboxSpy = vi.spyOn(outboxService, 'saveEvent');

    await eventBus.publish(mockEvent);

    expect(auditSpy).toHaveBeenCalledWith(mockEvent);
    expect(outboxSpy).toHaveBeenCalledWith(mockEvent);
  });

  it('debería llamar a los handlers suscritos a un evento', async () => {
    const handler = vi.fn();
    eventBus.subscribe('Test.Event', handler);

    await eventBus.publish(mockEvent);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(mockEvent);
  });

  it('no debería llamar handlers de otros eventos', async () => {
    const handler = vi.fn();
    eventBus.subscribe('Other.Event', handler);

    await eventBus.publish(mockEvent);

    expect(handler).not.toHaveBeenCalled();
  });
});
