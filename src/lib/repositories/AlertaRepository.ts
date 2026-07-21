import {
  collection,
  query,
  where,
  onSnapshot,
  Unsubscribe,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Alerta } from "@/types/core";

export class AlertaRepository {
  static subscribeAlertas(
    organizationId: string,
    onData: (alertas: Alerta[]) => void,
    onError?: (error: Error) => void,
  ): Unsubscribe {
    const q = query(
      collection(db, `alertas/${organizationId}/items`),
      where("resuelta", "==", false),
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(
          (doc) => ({ id: doc.id, ...doc.data() }) as Alerta,
        );
        const order = { critico: 0, advertencia: 1, info: 2 };
        data.sort((a, b) => order[a.nivel] - order[b.nivel]);
        onData(data);
      },
      (error) => {
        if (onError) onError(error);
        else console.error("Error subscribing to alertas:", error);
      },
    );
  }
}
