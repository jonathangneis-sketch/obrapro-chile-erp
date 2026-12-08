import { DomainEvent } from "../events/DomainEvent";

export interface AuditService {
  logEvent(event: DomainEvent): Promise<void>;
  getEventsByAggregate(aggregateId: string): Promise<DomainEvent[]>;
}

export class FirestoreAuditService implements AuditService {
  public async logEvent(event: DomainEvent): Promise<void> {
    // Aquí registraríamos en la colección audit_logs de Firestore.
    // Console log por ahora para pruebas.
    console.log("[FirestoreAuditService] Logged event:", event.eventId, event.eventType);
    
    // TODO: Implementar el log real con Firebase/Firestore
    /*
    const db = getFirestore();
    await addDoc(collection(db, "audit_logs"), {
      ...event,
      _timestamp: serverTimestamp()
    });
    */
  }

  public async getEventsByAggregate(aggregateId: string): Promise<DomainEvent[]> {
    void aggregateId;
    // TODO: Implementar consulta a Firestore
    return [];
  }
}
