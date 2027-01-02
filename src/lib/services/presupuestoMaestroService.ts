import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getCountFromServer,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";
import { ordenarPorCodigo } from "@/lib/domain/presupuesto/capitulos";
import {
  motivoNoBorrarPartida,
  PartidaNoBorrableError,
  type PartidaBorrable,
} from "@/lib/domain/presupuesto/borrarPartida";

export interface Partida {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  itemId: string;
  avancePct: number;

  // Costos incurridos reales
  costoIncurridoMateriales?: number;
  costoIncurridoManoObra?: number;
  costoIncurridoEquipos?: number;
  costoIncurridoTotal?: number;

  /**
   * Costo COMPROMETIDO: órdenes de compra ya aprobadas cuyo material aún no
   * se recibe ni se consume. Lo escribe `procesarAprobacionCascade()`
   * (abastecimientoService) al aprobar una OC, con `increment()` atómico.
   *
   * Es intencionalmente un campo SEPARADO de `costoIncurridoTotal`: son dos
   * momentos distintos del dinero y sumarlos en el mismo campo contaría el
   * mismo peso dos veces.
   *   - comprometido → aprobado, aún no recibido. Ya no está disponible.
   *   - incurrido    → consumido en obra. Costo real ejecutado.
   */
  costoComprometido?: number;

  /**
   * Clave de cubicación que respalda esta partida (el `partidaId` de las
   * líneas de cubicación, p. ej. «hormigon_pilares»). Es el vínculo explícito
   * que usa la conciliación cubicación ↔ presupuesto. Ausente en partidas
   * creadas a mano o antes de que existiera.
   */
  claveCubicacion?: string;

  /**
   * Especialidad de la partida (eléctrica, sanitaria, estructural, gas).
   *
   * Opcional y ausente en los presupuestos cargados antes de que existiera:
   * los lectores deben tratarlo como opcional y caer en "General". Se agrega
   * acá porque el parte diario la mostraba cableada a "General" con un TODO,
   * sin consultar el dato.
   */
  especialidad?: string;

  /** Título del capítulo del presupuesto importado (ver `domain/presupuesto/capitulos`). */
  capituloNombre?: string;
  creadoPorImportacion?: boolean;

  /**
   * Metrado físico ejecutado acumulado en la unidad de la partida.
   *
   * Este es el datum que escribe el parte diario (`cantidadEjecutada`) y el que
   * leen EDP y el reporte semanal. Ausente en presupuestos contra los que nunca
   * se registró un parte. El parte diario prefiere este campo cuando existe y,
   * si no, deriva desde `avancePct` (cantidad × %/100) en vez de usar campos de
   * costo — que es lo que pasaba antes y mezclaba pesos con metros cuadrados.
   */
  cantidadEjecutada?: number;

  /**
   * Nombre anterior del mismo dato físico, conservado solo como respaldo de
   * lectura para registros históricos. No se escribe en esta rama.
   */
  metradoEjecutado?: number;

  /** Cantidad ya cobrada en estados de pago aprobados. La escribe la aprobación del EDP. */
  cantidadFacturada?: number;
}

export interface EDPPartida {
  partidaId: string;
  descripcion: string;
  avancePct: number;
  avanceAnteriorPct: number;
  cantidadContrato: number;
  precioUnitario: number;
  montoEDP: number;
}

export interface EDP {
  id: string;
  numero: number;
  fecha: string;
  estado: "borrador" | "enviado" | "aprobado" | "pagado";
  partidas: EDPPartida[];
  montoNeto: number;
  iva: number;
  montoTotal: number;
  observaciones: string;
}

export const presupuestoMaestroService = {
  // ── PARTIDAS ──

  subscribeToPartidas(
    proyectoId: string,
    callback: (partidas: Partida[]) => void,
  ) {
    const q = query(
      collection(db, `proyectos/${proyectoId}/presupuesto_partidas`),
      orderBy("codigo"),
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => doc.data() as Partida);
        // Firestore ordena el código como texto; se reordena por números.
        callback(ordenarPorCodigo(data));
      },
      (error) => {
        console.error("Error al suscribirse a partidas:", error);
      },
    );
  },

  /**
   * Cuántas partidas tiene la obra, sin descargarlas (una consulta de conteo).
   * Misma colección que `listPartidas`, así que rigen las mismas reglas.
   */
  async contarPartidas(proyectoId: string): Promise<number> {
    const snap = await getCountFromServer(
      collection(db, `proyectos/${proyectoId}/presupuesto_partidas`),
    );
    return snap.data().count;
  },

  /** Lectura puntual (no realtime) — para rollups/dashboards que agregan varios proyectos a la vez. */
  async listPartidas(proyectoId: string): Promise<Partida[]> {
    const snap = await getDocs(
      collection(db, `proyectos/${proyectoId}/presupuesto_partidas`),
    );
    return ordenarPorCodigo(snap.docs.map((d) => d.data() as Partida));
  },

  /**
   * `avancePct` es opcional a propósito (a diferencia del resto de `Partida`,
   * que sigue siendo obligatorio): con `{ merge: true }`, un campo AUSENTE
   * del objeto no se toca en Firestore, pero un campo presente con valor 0
   * SÍ lo sobrescribe. `itemizadoService.reenviarAlPresupuesto` reenvía las
   * mismas partidas cada vez que alguien resincroniza el itemizado — si
   * `avancePct` fuera obligatorio acá, cada reenvío volvía a poner el avance
   * físico en 0%, borrando el progreso real ya registrado (auditoría
   * 2026-09-16). El llamador solo debe incluirlo al crear una partida nueva.
   */
  async savePartida(
    proyectoId: string,
    partida: Omit<Partida, "avancePct"> & { avancePct?: number },
  ) {
    const docRef = doc(
      db,
      `proyectos/${proyectoId}/presupuesto_partidas`,
      partida.id,
    );
    await setDoc(docRef, partida, { merge: true });
  },

  /** Guarda solo los campos indicados; el resto de la partida no se toca. */
  async actualizarPartida(proyectoId: string, partidaId: string, cambios: Partial<Omit<Partida, "id">>) {
    await setDoc(doc(db, `proyectos/${proyectoId}/presupuesto_partidas`, partidaId), cambios, { merge: true });
  },

  /**
   * Borra una partida SOLO si no tiene avance, costo (incurrido o comprometido)
   * ni cantidades cobradas. Relee el documento: la fila en pantalla puede estar
   * desactualizada. Lanza `PartidaNoBorrableError` con el motivo si no se puede.
   */
  async deletePartida(proyectoId: string, partidaId: string) {
    const docRef = doc(
      db,
      `proyectos/${proyectoId}/presupuesto_partidas`,
      partidaId,
    );
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const motivo = motivoNoBorrarPartida(snap.data() as PartidaBorrable);
      if (motivo) throw new PartidaNoBorrableError(motivo);
    }
    await deleteDoc(docRef);
  },

  // ── ESTADOS DE PAGO (EDP) ──

  subscribeToEDPs(proyectoId: string, callback: (edps: EDP[]) => void) {
    const q = query(
      collection(db, `proyectos/${proyectoId}/edps`),
      orderBy("numero"),
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => doc.data() as EDP);
        callback(data);
      },
      (error) => {
        console.error("Error al suscribirse a EDPs:", error);
      },
    );
  },

  async saveEDP(proyectoId: string, edp: EDP) {
    const docRef = doc(db, `proyectos/${proyectoId}/edps`, edp.id);
    await setDoc(docRef, edp, { merge: true });
  },

  async updateEDPEstado(
    proyectoId: string,
    edpId: string,
    estado: EDP["estado"],
  ) {
    const docRef = doc(db, `proyectos/${proyectoId}/edps`, edpId);
    await setDoc(docRef, { estado }, { merge: true });
  },
};
