/**
 * No Conformidades de obra en Firestore: `proyectos/{id}/no_conformidades`
 * (la misma subcolección que ya leen el reporte semanal y la cola sin conexión).
 *
 * - El correlativo NC-001… sale de un contador por proyecto
 *   (`proyectos/{id}/contadores/no_conformidades`) dentro de una transacción:
 *   dos personas registrando a la vez no reciben el mismo número.
 * - Cada cambio de estado se valida con las reglas del dominio y queda en el
 *   historial (quién, cuándo, de qué a qué y por qué).
 * - Permisos: la regla comodín de `proyectos/{id}/{coleccion}` (lectura para
 *   miembros, escritura para owner/editor).
 */
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { fechaISOChile } from "@/lib/formato/fecha";
import {
  formatearNumeroNC,
  validarNuevaNC,
  validarTransicionNC,
  type EstadoNC,
  type NoConformidad,
  type NuevaNC,
} from "@/lib/domain/calidad/noConformidades";

const col = (proyectoId: string) => collection(db, "proyectos", proyectoId, "no_conformidades");
const contador = (proyectoId: string) => doc(db, "proyectos", proyectoId, "contadores", "no_conformidades");

export class ErrorNC extends Error {}

export const noConformidadesService = {
  suscribir(
    proyectoId: string,
    alCambiar: (lista: NoConformidad[]) => void,
    alFallar?: (err: unknown) => void,
  ): () => void {
    if (!db || !proyectoId) return () => {};
    return onSnapshot(
      col(proyectoId),
      (snap) => alCambiar(snap.docs.map((d) => ({ ...(d.data() as Omit<NoConformidad, "id">), id: d.id }))),
      (err) => {
        console.error("[noConformidades] suscripción", err);
        alFallar?.(err);
      },
    );
  },

  async crear(
    proyectoId: string,
    datos: NuevaNC,
    uid: string,
    organizationId?: string,
  ): Promise<NoConformidad> {
    const errores = validarNuevaNC(datos);
    const primero = Object.values(errores)[0];
    if (primero) throw new ErrorNC(primero);

    const ref = doc(col(proyectoId));
    const ahora = new Date().toISOString();
    return runTransaction(db, async (tx) => {
      const c = await tx.get(contador(proyectoId));
      const n = (c.exists() ? Number(c.data().ultimo) || 0 : 0) + 1;
      const nc: NoConformidad = {
        id: ref.id,
        numero: formatearNumeroNC(n),
        proyectoId,
        ...(organizationId ? { organizationId } : {}),
        estado: "Abierta",
        fechaDeteccion: datos.fechaDeteccion,
        descripcion: datos.descripcion.trim(),
        origen: datos.origen,
        gravedad: datos.gravedad,
        ...(datos.ubicacion?.trim() ? { ubicacion: datos.ubicacion.trim() } : {}),
        responsable: datos.responsable.trim(),
        fechaCompromiso: datos.fechaCompromiso,
        ...(datos.causaRaiz?.trim() ? { causaRaiz: datos.causaRaiz.trim() } : {}),
        creadoPor: uid,
        creadoEn: ahora,
        actualizadoEn: ahora,
        historial: [],
      };
      tx.set(contador(proyectoId), { ultimo: n }, { merge: true });
      const { id: _id, ...sinId } = nc;
      void _id;
      tx.set(ref, sinId);
      return nc;
    });
  },

  /** Guarda causa raíz, acción correctiva o verificación (sin cambiar estado). */
  async actualizarTratamiento(
    proyectoId: string,
    nc: NoConformidad,
    cambios: Partial<Pick<NoConformidad, "causaRaiz" | "accionCorrectiva" | "verificacionEficacia" | "responsable" | "fechaCompromiso">>,
  ): Promise<void> {
    if (nc.estado === "Cerrada") throw new ErrorNC("La no conformidad está cerrada y no se puede modificar.");
    const limpio: Record<string, string> = {};
    for (const [k, v] of Object.entries(cambios)) if (typeof v === "string") limpio[k] = v.trim();
    if (limpio.responsable === "") throw new ErrorNC("El responsable no puede quedar vacío.");
    await updateDoc(doc(col(proyectoId), nc.id), { ...limpio, actualizadoEn: new Date().toISOString() });
  },

  async cambiarEstado(
    proyectoId: string,
    nc: NoConformidad,
    a: EstadoNC,
    uid: string,
    nota?: string,
  ): Promise<void> {
    // Valida contra el estado vigente en Firestore (no la copia local): evita
    // cerrar dos veces o aplicar una transición sobre un estado ya cambiado.
    const ref = doc(col(proyectoId), nc.id);
    const ahora = new Date().toISOString();
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new ErrorNC("La no conformidad ya no existe.");
      const actual = { ...(snap.data() as Omit<NoConformidad, "id">), id: nc.id } as NoConformidad;
      const motivo = validarTransicionNC(actual, a, nota);
      if (motivo) throw new ErrorNC(motivo);
      const historial = Array.isArray(actual.historial) ? actual.historial : [];
      tx.update(ref, {
        estado: a,
        actualizadoEn: ahora,
        ...(a === "Cerrada" ? { fechaCierre: fechaISOChile(), cerradaPor: uid } : {}),
        historial: [
          ...historial,
          { fecha: ahora, uid, de: actual.estado, a, ...(nota?.trim() ? { nota: nota.trim() } : {}) },
        ],
      });
    });
  },
};
