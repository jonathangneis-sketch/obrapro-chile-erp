import { db } from "@/lib/firebase";
import { writeBatch, doc, getDoc, increment, collection } from "firebase/firestore";

export interface ParteDiario {
  id: string;
  proyectoId: string;
  fecha: string; // YYYY-MM-DD
  avances: Array<{
    partidaId: string;
    porcentajeRegistrado: number; // Ej: 5.5 (%)
  }>;
  consumos: Array<{
    materialId: string;
    cantidadConsumida: number;
  }>;
  trabajadores: Array<{
    trabajadorId: string;
    hhNormales: number;
    hhExtras: number;
  }>;
}

export async function procesarParteDiario(
  parte: ParteDiario,
  organizationId: string
): Promise<void> {
  const batch = writeBatch(db);

  // 1. Guardar el documento del parte diario como inmutable
  const parteRef = doc(db, `partes_diarios`, parte.id);
  batch.set(parteRef, {
    ...parte,
    organizationId,
    estado: 'aprobado',
    procesadoEn: new Date(),
  });

  // DESTINO A — AVANCE (Gantt + Itemizado)
  for (const avance of parte.avances) {
    // Actualiza en itemizado
    const partidaRef = doc(db, `partidas`, avance.partidaId);
    batch.update(partidaRef, {
      avanceReal: increment(avance.porcentajeRegistrado)
    });

    // Actualiza en gantt (espejo)
    // Asumimos que la TareaGantt tiene el mismo ID que la Partida o un campo que lo linkea
    const tareaGanttRef = doc(db, `tareas_gantt`, avance.partidaId);
    batch.update(tareaGanttRef, {
      avanceReal: increment(avance.porcentajeRegistrado)
    });
  }

  // DESTINO B — BODEGA (Inventario)
  // Nota: Para verificar stockMinimo en un Batch, deberíamos leer los docs primero, 
  // pero Firestore increment no devuelve el nuevo valor. 
  // Para generar alertas precisas, se recomienda hacerlo con una Cloud Function trigger 
  // o haciendo getDoc antes del batch. Aquí hacemos el update transaccional.
  for (const consumo of parte.consumos) {
    const inventarioRef = doc(db, `inventario`, consumo.materialId);
    batch.update(inventarioRef, {
      stockActual: increment(-consumo.cantidadConsumida)
    });
    // La alerta de STOCK_MINIMO idealmente se levanta desde un trigger de BD, 
    // o leyendo el stock actual antes de este batch.
  }

  // DESTINO C — RRHH (Horas trabajadas)
  for (const t of parte.trabajadores) {
    const mes = parte.fecha.substring(0, 7); // YYYY-MM
    const hhRef = doc(db, `hh_trabajador`, `${t.trabajadorId}_${mes}`);
    
    // Set con merge por si es el primer registro del mes
    batch.set(hhRef, {
      organizationId,
      trabajadorId: t.trabajadorId,
      mes,
      horasNormales: increment(t.hhNormales),
      horasExtra: increment(t.hhExtras),
      proyectos: {
        [parte.proyectoId]: increment(t.hhNormales + t.hhExtras)
      }
    }, { merge: true });
  }

  // EJECUTAR BATCH (Atomicidad total)
  await batch.commit();
}
