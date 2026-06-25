import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Alerta } from '@/types/core';

export const useAlertas = (organizationId: string | undefined) => {
  const [alertas, setAlertas] = useState<Alerta[]>([]);

  useEffect(() => {
    if (!organizationId) return;

    const q = query(
      collection(db, `alertas/${organizationId}/items`),
      where('resuelta', '==', false)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Alerta));
      const order = { critico: 0, advertencia: 1, info: 2 };
      data.sort((a, b) => order[a.nivel] - order[b.nivel]);
      setAlertas(data);
    }, (error) => {
      console.error("Error fetching alertas:", error);
    });

    return () => unsubscribe();
  }, [organizationId]);

  return {
    alertas,
    alertasCriticas: alertas.filter(a => a.nivel === 'critico'),
    totalSinResolver: alertas.length,
    resolverAlerta: async (id: string) => {
      // Stub
    },
    ignorarAlerta: async (id: string) => {
      // Stub
    }
  };
};
