import {
  collection,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "../firebase";
import { Cubicacion, CubicacionInput } from "@/types/cubicacion";
import { Partida } from "@/types/core";
import { calcularCubicacion } from "../services/cubicacionService";

/**
 * CubicacionRepository — acceso a Partidas y sus memorias de cálculo (cubicaciones).
 *
 * ⚠ MIGRACIÓN DE UNIFICACIÓN (jul-2026): antes este repositorio operaba sobre el
 * esquema legado `obras/{empresaId}/proyectos/{proyectoId}/partidas`, que estaba
 * DESCONECTADO del hogar canónico de Partida usado por todo el motor de dinero
 * (Presupuesto Maestro, EDP con retención + bloqueo F30-1, BIM 5D):
 * `proyectos/{proyectoId}/presupuesto_partidas` (ver presupuestoMaestroService y
 * edpService). Consecuencias del esquema viejo, confirmadas en auditoría:
 *   - El picker de avance del Parte Diario (que usa subscribePartidas) leía la
 *     colección legada, que NADIE poblaba por el flujo normal → salía vacía y no
 *     se podía registrar avance físico contra partidas reales.
 *   - La página per-partida de cubicaciones estaba huérfana (ninguna ruta la
 *     enlazaba) y escribía a un hogar que el resto de la app no leía.
 * Tras esta migración, TODO lee/escribe el canon `presupuesto_partidas`, de modo
 * que la cubicación y el avance diario convergen al mismo dato que se factura.
 *
 * El parámetro `empresaId` se conserva en las firmas por compatibilidad con los
 * llamadores existentes (parte-diario y la página de cubicaciones), pero ya no se
 * usa en las rutas porque `presupuesto_partidas` está scopeado por proyecto, no
 * por empresa. Se marca como `_empresaId` para indicar que es intencionalmente
 * ignorado.
 */
export class CubicacionRepository {
  static subscribePartidas(
    _empresaId: string,
    proyectoId: string,
    callback: (partidas: Partida[]) => void,
  ): () => void {
    const q = query(
      collection(db, "proyectos", proyectoId, "presupuesto_partidas"),
    );
    return onSnapshot(q, (snap) => {
      const data = snap.docs.map(
        (docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as Partida,
      );
      callback(data);
    });
  }

  /**
   * Lectura puntual (one-shot) de las partidas del Presupuesto Maestro.
   *
   * `subscribePartidas` mantiene un listener abierto, que es lo correcto para
   * una vista de obra en vivo pero un costo innecesario en formularios que solo
   * necesitan poblar un selector una vez (p. ej. vincular un trato a su
   * partida). Comparte exactamente la misma colección canónica, así que no
   * introduce un segundo hogar de datos.
   */
  static async getPartidas(proyectoId: string): Promise<Partida[]> {
    const snap = await getDocs(
      collection(db, "proyectos", proyectoId, "presupuesto_partidas"),
    );
    return snap.docs.map(
      (docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as Partida,
    );
  }

  static subscribePartida(
    _empresaId: string,
    proyectoId: string,
    partidaId: string,
    callback: (partida: Partida | null) => void,
  ): () => void {
    const docRef = doc(
      db,
      "proyectos",
      proyectoId,
      "presupuesto_partidas",
      partidaId,
    );
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        callback({ id: docSnap.id, ...docSnap.data() } as Partida);
      } else {
        callback(null);
      }
    });
  }

  static subscribeCubicaciones(
    _empresaId: string,
    proyectoId: string,
    partidaId: string,
    callback: (cubicaciones: Cubicacion[]) => void,
  ): () => void {
    const q = query(
      collection(
        db,
        "proyectos",
        proyectoId,
        "presupuesto_partidas",
        partidaId,
        "cubicaciones",
      ),
      orderBy("_ts", "desc"),
    );
    return onSnapshot(q, (snap) => {
      const data = snap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Cubicacion,
      );
      callback(data);
    });
  }

  static async guardarYActualizarPartida(
    _empresaId: string,
    proyectoId: string,
    partidaId: string,
    input: CubicacionInput,
  ): Promise<string> {
    const cantidadFinal = calcularCubicacion(input);
    let nuevaId = "";

    await runTransaction(db, async (transaction) => {
      const partidaRef = doc(
        db,
        "proyectos",
        proyectoId,
        "presupuesto_partidas",
        partidaId,
      );
      const cubicacionesColRef = collection(
        db,
        "proyectos",
        proyectoId,
        "presupuesto_partidas",
        partidaId,
        "cubicaciones",
      );
      const nuevaCubicacionRef = doc(cubicacionesColRef);
      nuevaId = nuevaCubicacionRef.id;

      const partidaSnap = await transaction.get(partidaRef);
      if (!partidaSnap.exists()) {
        throw new Error("La partida maestra no existe en el Presupuesto.");
      }

      const partidaData = partidaSnap.data() as Partida;
      const cantidadAnterior = partidaData.cantidad || 0;
      const nuevaCantidadGlobal = cantidadAnterior + cantidadFinal;

      const payload: Cubicacion = {
        ...input,
        id: nuevaId,
        organizationId: _empresaId,
        cantidadFinal,
        _ts: serverTimestamp(),
      } as Cubicacion;

      transaction.set(nuevaCubicacionRef, payload);
      transaction.update(partidaRef, {
        cantidad: Number(nuevaCantidadGlobal.toFixed(3)),
        _ts: serverTimestamp(),
      });
    });

    return nuevaId;
  }

  static async eliminarCubicacionYActualizarPartida(
    _empresaId: string,
    proyectoId: string,
    partidaId: string,
    cubicacionId: string,
  ): Promise<void> {
    await runTransaction(db, async (transaction) => {
      const partidaRef = doc(
        db,
        "proyectos",
        proyectoId,
        "presupuesto_partidas",
        partidaId,
      );
      const cubicacionRef = doc(
        db,
        "proyectos",
        proyectoId,
        "presupuesto_partidas",
        partidaId,
        "cubicaciones",
        cubicacionId,
      );

      const cubicacionSnap = await transaction.get(cubicacionRef);
      if (!cubicacionSnap.exists()) {
        throw new Error("La cubicación no existe.");
      }
      const dataCubi = cubicacionSnap.data() as Cubicacion;

      const partidaSnap = await transaction.get(partidaRef);
      if (!partidaSnap.exists()) {
        throw new Error("La partida maestra no existe en el Presupuesto.");
      }

      const partidaData = partidaSnap.data() as Partida;
      const cantidadAnterior = partidaData.cantidad || 0;

      let nuevaCantidadGlobal = cantidadAnterior - dataCubi.cantidadFinal;
      if (nuevaCantidadGlobal < 0) nuevaCantidadGlobal = 0;

      transaction.delete(cubicacionRef);
      transaction.update(partidaRef, {
        cantidad: Number(nuevaCantidadGlobal.toFixed(3)),
        _ts: serverTimestamp(),
      });
    });
  }
}
