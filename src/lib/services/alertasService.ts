import { db } from "@/lib/firebase";
import { collection, addDoc, Timestamp } from "firebase/firestore";

export async function generarAlertaStockMinimo(
  materialId: string,
  stockActual: number,
  orgId: string,
) {
  await addDoc(collection(db, `alertas/${orgId}/items`), {
    tipo: "STOCK_MINIMO",
    nivel: "critico",
    mensaje: `Stock bajo mínimo para material ${materialId} (${stockActual} restantes)`,
    modulo: "bodega",
    entidadId: materialId,
    url: `/dashboard/abastecimiento/bodega-central?material=${materialId}`,
    resuelta: false,
    creadoEn: Timestamp.now(),
  });
}

export async function generarAlertaPartidaAtrasada(
  tareaId: string,
  diasAtraso: number,
  orgId: string,
) {
  await addDoc(collection(db, `alertas/${orgId}/items`), {
    tipo: "PARTIDA_ATRASADA",
    nivel: "advertencia",
    mensaje: `Partida ${tareaId} presenta atraso de ${diasAtraso} días`,
    modulo: "gantt",
    entidadId: tareaId,
    url: `/dashboard/proyectos/herramientas/programacion?tarea=${tareaId}`,
    resuelta: false,
    creadoEn: Timestamp.now(),
  });
}
