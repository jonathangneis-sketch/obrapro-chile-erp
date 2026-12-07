import { db } from "../firebase";
import { collection, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { sinUndefined } from "@/lib/utils/firestoreData";

// Definición básica de un evento de dominio
export interface DomainEvent<TPayload = unknown> {
  eventId: string;
  eventType: string;
  timestamp: unknown;
  payload: TPayload;
  context: {
    tenantId: string;
    obraId?: string | null;
    centroCostoId?: string | null;
    actor: {
      userId: string;
      source: string;
    };
  };
}

export type EventHandler = (event: DomainEvent) => Promise<void>;

class EventBus {
  private handlers: Map<string, EventHandler[]> = new Map();

  subscribe(eventType: string, handler: EventHandler) {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
  }

  async publish(eventType: string, payload: Record<string, unknown>, context: DomainEvent["context"]) {
    const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const event: DomainEvent = {
      eventId,
      eventType,
      payload,
      context,
      timestamp: serverTimestamp(),
    };

    console.log(`[EVENT_BUS] Publicando evento: ${eventType}`, {
      payload,
      context,
    });

    try {
      // 1. Persistir el evento (Event Sourcing) en domain_events
      const eventRef = doc(collection(db, "domain_events"), eventId);
      await setDoc(eventRef, sinUndefined(event));

      // 2. Ejecutar handlers suscritos (sincrónico fire-and-forget en Next.js Server Actions)
      const eventHandlers = this.handlers.get(eventType) || [];
      if (eventHandlers.length > 0) {
        // Ejecutamos en background (Promise.allSettled) para no bloquear la transacción principal
        Promise.allSettled(eventHandlers.map((h) => h(event))).then(
          (results) => {
            results.forEach((r, idx) => {
              if (r.status === "rejected") {
                console.error(
                  `[EVENT_BUS] Error en handler ${idx} para ${eventType}:`,
                  r.reason,
                );
              }
            });
          },
        );
      }
    } catch (e) {
      console.error(`[EVENT_BUS] Fallo al persistir evento ${eventType}:`, e);
      // Podríamos decidir si lanzar el error (throw) para hacer rollback de la Tx principal
      // Por ahora no bloqueamos para ser robustos a caídas temporales de Firestore.
    }

    return event;
  }
}

export const eventBus = new EventBus();

import { registerEventHandlers } from "./handlers/index";

// Wrapper compatible con el código existente
export async function publishEvent(
  eventType: string,
  payload: Record<string, unknown>,
  context: DomainEvent["context"],
) {
  registerEventHandlers();
  return eventBus.publish(eventType, payload, context);
}
