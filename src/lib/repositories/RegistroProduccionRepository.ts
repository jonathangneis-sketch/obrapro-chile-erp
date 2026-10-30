import {
  collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import type { RegistroProduccion } from "@/lib/domain/hr/registroProduccion";

/**
 * Registros de producción por trabajador: colección plana `rrhh_produccion`
 * (organizationId obligatorio). Las reglas impiden editar lo ya liquidado y
 * borrar lo validado.
 */
const COL = "rrhh_produccion";

export class RegistroProduccionRepository {
  /** Crea el registro; si ya existe uno validado o liquidado con la misma clave, NO lo pisa. */
  static async crear(
    organizationId: string,
    registro: Omit<RegistroProduccion, "validado" | "liquidacionId">,
    creadoPor: string,
  ): Promise<"creado" | "ya_existe"> {
    const ref = doc(db, COL, `${organizationId}_${registro.id}`);
    const previo = await getDoc(ref);
    if (previo.exists()) {
      const d = previo.data();
      if (d.validado === true || d.liquidacionId) return "ya_existe";
    }
    await setDoc(ref, {
      ...registro,
      id: registro.id,
      organizationId,
      validado: false,
      creadoPor,
      creadoEn: serverTimestamp(),
    });
    return "creado";
  }

  static async listarPorTrabajadorPeriodo(
    organizationId: string,
    trabajadorId: string,
    periodo: string,
  ): Promise<RegistroProduccion[]> {
    const snap = await getDocs(
      query(
        collection(db, COL),
        where("organizationId", "==", organizationId),
        where("trabajadorId", "==", trabajadorId),
        where("periodo", "==", periodo),
      ),
    );
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: x.id as string,
        trabajadorId: x.trabajadorId,
        concepto: x.concepto,
        fecha: x.fecha,
        periodo: x.periodo,
        unidad: x.unidad,
        cantidad: x.cantidad,
        precioUnitario: x.precioUnitario,
        montoGanado: x.montoGanado,
        proyectoId: x.proyectoId,
        partidaId: x.partidaId,
        validado: x.validado === true,
        liquidacionId: x.liquidacionId || undefined,
      } satisfies RegistroProduccion;
    });
  }

  static async validar(organizationId: string, id: string, uid: string): Promise<void> {
    await updateDoc(doc(db, COL, `${organizationId}_${id}`), {
      validado: true,
      validadoPor: uid,
      validadoEn: serverTimestamp(),
    });
  }

  /** Marca como liquidados los registros que entraron a una liquidación emitida. */
  static async marcarLiquidados(organizationId: string, ids: readonly string[], liquidacionId: string): Promise<void> {
    if (!ids.length) return;
    const batch = writeBatch(db);
    for (const id of ids) {
      batch.update(doc(db, COL, `${organizationId}_${id}`), { liquidacionId, liquidadoEn: serverTimestamp() });
    }
    await batch.commit();
  }
}
