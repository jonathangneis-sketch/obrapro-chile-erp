import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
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
 * Ruta de guardado: proyectos/{proyectoId}/partes_diarios/{fechaYYYYMMDD}
 *
 * ⚠ MIGRACIÓN obras/→proyectos/ Paso 3 (21-jul-2026, CERRADA): el write
 * legado a obras/{empresaId}/proyectos/{id}/partes_diarios se retiró tras
 * confirmar con el backfill (scripts/backfill-partes-diarios.ts, ejecutado
 * en producción) que la colección legada estaba VACÍA — 0 partes que migrar.
 * `empresaId` se mantiene en la firma por compatibilidad con el caller
 * (ejecucion/parte-diario/page.tsx) y como validación de entrada, aunque ya
 * no participa en la ruta de escritura.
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

/**
 * Fecha ("YYYY-MM-DD") del parte diario más reciente de la obra, o null si no
 * hay ninguno. Lo usa la ficha de obra para avisar cuando el libro de obra se
 * dejó de llenar. Un solo campo ordenado: no requiere índice compuesto.
 */
export async function obtenerFechaUltimoParteDiario(
  proyectoId: string,
): Promise<string | null> {
  const snap = await getDocs(
    query(
      collection(db, "proyectos", proyectoId, "partes_diarios"),
      orderBy("fecha", "desc"),
      limit(1),
    ),
  );
  if (snap.empty) return null;
  const fecha = snap.docs[0].data()?.fecha;
  return typeof fecha === "string" ? fecha.slice(0, 10) : snap.docs[0].id.slice(0, 10);
}
