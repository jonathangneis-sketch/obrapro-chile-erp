import {
  doc,
  writeBatch,
  increment,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";

export interface ParteDiarioData {
  asistencia: {
    trabajadorId: string;
    nombre: string;
    rut: string;
    cargo: string;
    estado: string; // "presente" | "ausente" | "licencia"
  }[];
  avance: {
    partidaId: string;
    nombre: string;
    unidad: string;
    cantidadHoy: number;
  }[];
  clima: {
    condicion: string | null;
    fotosUrls: string[];
    novedades: {
      id: string;
      texto: string;
      tipo: string;
      hora: string;
    }[];
  };
}

/**
 * Guarda el reporte del Parte Diario en Firestore (soporta modo Offline).
 * Ruta de guardado: obras/{empresaId}/proyectos/{proyectoId}/partes_diarios/{fechaYYYYMMDD}
 */
export async function guardarParteDiario(
  empresaId: string,
  proyectoId: string,
  fechaStr: string, // Formato YYYY-MM-DD
  data: ParteDiarioData,
): Promise<void> {
  if (!empresaId || !proyectoId || !fechaStr) {
    throw new Error("Faltan identificadores para guardar el parte diario");
  }

  // Generamos la referencia al documento del parte diario del día en el schema V3
  const batch = writeBatch(db);

  const docRef = doc(
    db,
    "obras",
    empresaId,
    "proyectos",
    proyectoId,
    "partes_diarios",
    fechaStr,
  );

  // ⚠ MIGRACIÓN obras/→proyectos/ Paso 1 (21-jul-2026): doble escritura
  // ADITIVA. El parte se escribe también en el hogar canónico
  // proyectos/{id}/partes_diarios (mismo path que offlineQueueService y que
  // leen dashboard/copiloto). Se mantiene el write legado obras/ para no
  // romper nada mientras se hace el backfill (Paso 2); se retirará en el
  // Paso 3. Ambos en el mismo batch → atómico.
  const docRefCanonico = doc(
    db,
    "proyectos",
    proyectoId,
    "partes_diarios",
    fechaStr,
  );

  const payload = {
    ...data,
    fecha: fechaStr,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // 1. Guardar el Parte Diario (con merge por si hay reportes paralelos)
  batch.set(docRef, payload, { merge: true });
  batch.set(docRefCanonico, payload, { merge: true });

  // 2. Consolidar el avance en el hogar canónico de Partida
  //
  // El avance físico reportado a diario se acumula en
  // "proyectos/{id}/presupuesto_partidas/{partidaId}.cantidadEjecutada", que es
  // lo que lee edpService.generarBorradorEDP() para determinar cuánto se puede
  // facturar (cantidadEjecutada - cantidadFacturada) y lo que alimenta
  // presupuestoMaestroService/PanelPresupuestoMaestro y BIM 5D.
  //
  // ⚠ UNIFICACIÓN (jul-2026): antes esto hacía DOBLE escritura — también
  // actualizaba el esquema legado "obras/{empresaId}/proyectos/{id}/partidas",
  // que estaba desconectado del motor de facturación. Ese write legacy se
  // eliminó porque CubicacionRepository (el único lector de esa colección, vía
  // el picker de avance de esta misma página) ya fue repuntado al canon
  // presupuesto_partidas. Se usa set+merge (no update) porque la partida podría
  // no existir aún en presupuesto_partidas cuando se reporta el primer avance.
  for (const item of data.avance) {
    if (item.cantidadHoy > 0) {
      const partidaCanonicaRef = doc(
        db,
        "proyectos",
        proyectoId,
        "presupuesto_partidas",
        item.partidaId,
      );
      batch.set(
        partidaCanonicaRef,
        {
          cantidadEjecutada: increment(item.cantidadHoy),
          _ts: serverTimestamp(),
        },
        { merge: true },
      );
    }
  }

  // Ejecución atómica (Offline-First compatible)
  await batch.commit();
}
