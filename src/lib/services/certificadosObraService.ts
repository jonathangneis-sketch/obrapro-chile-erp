/**
 * Certificados de especialidades en `proyectos/{id}/certificados_obra`.
 *
 * Permisos: comodín de `proyectos/{id}/{coleccion}` (leen los miembros, escriben
 * owner/editor). Sin señal, la promesa de Firestore no se resuelve hasta volver
 * la conexión: quien llama no debe esperarla para cerrar el formulario. El
 * registro aparece de inmediato por `suscribir`, marcado `porEnviar`.
 */
import { collection, deleteDoc, doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { sinUndefined } from "@/lib/utils/firestoreData";
import type { CertificadoObra, DatosCertificado } from "@/lib/domain/permisos/certificados";

export type CertificadoEnPantalla = CertificadoObra & { porEnviar: boolean };

const col = (proyectoId: string) => collection(db, "proyectos", proyectoId, "certificados_obra");
const limpio = (v: string | undefined) => v?.trim() || undefined;

export const certificadosObraService = {
  suscribir(
    proyectoId: string,
    alCambiar: (lista: CertificadoEnPantalla[], desdeCache: boolean) => void,
    alFallar: (err: unknown) => void,
  ): () => void {
    return onSnapshot(
      col(proyectoId),
      { includeMetadataChanges: true },
      (snap) =>
        alCambiar(
          snap.docs.map((d) => ({
            ...(d.data() as Omit<CertificadoObra, "id">),
            id: d.id,
            porEnviar: d.metadata.hasPendingWrites,
          })),
          snap.metadata.fromCache,
        ),
      alFallar,
    );
  },

  /** Crea o reemplaza. La promesa se rechaza si el servidor no acepta el cambio. */
  guardar(
    proyectoId: string,
    datos: DatosCertificado,
    autor: { uid: string; organizationId: string },
    anterior?: CertificadoObra,
  ): Promise<void> {
    const ref = anterior ? doc(col(proyectoId), anterior.id) : doc(col(proyectoId));
    const ahora = new Date().toISOString();
    return setDoc(
      ref,
      sinUndefined({
        proyectoId,
        organizationId: autor.organizationId,
        tipo: datos.tipo.trim(),
        especialidad: datos.especialidad.trim(),
        numero: limpio(datos.numero),
        emisor: limpio(datos.emisor),
        fechaEmision: limpio(datos.fechaEmision),
        fechaVencimiento: limpio(datos.fechaVencimiento),
        partidaId: limpio(datos.partidaId),
        partidaNombre: datos.partidaId ? limpio(datos.partidaNombre) : undefined,
        creadoPor: anterior?.creadoPor ?? autor.uid,
        creadoEn: anterior?.creadoEn ?? ahora,
        actualizadoEn: ahora,
      }),
    );
  },

  eliminar(proyectoId: string, id: string): Promise<void> {
    return deleteDoc(doc(col(proyectoId), id));
  },
};
