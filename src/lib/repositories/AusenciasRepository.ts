import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { sinUndefined } from "@/lib/utils/firestoreData";
import type { AusenciaRRHH } from "@/lib/domain/hr/ausencias";

/**
 * Licencias médicas y permisos legales — colección plana `rrhh_ausencias`
 * con `organizationId`.
 *
 * Es dato de salud (Ley 21.719): las reglas la dejan solo a SUPER_ADMIN,
 * ADMIN, RRHH y CONTADOR, igual que la nómina. Por eso NO se guarda en
 * `vacaciones` ni en `trabajadores`, que lee cualquier miembro.
 *
 * Las ausencias no se borran: se anulan (queda el rastro de quién y cuándo),
 * porque una liquidación emitida pudo haberse calculado con ellas.
 */
const COLECCION = "rrhh_ausencias";

export class AusenciasRepository {
  static async listar(orgId: string): Promise<AusenciaRRHH[]> {
    const snap = await getDocs(query(collection(db, COLECCION), where("organizationId", "==", orgId)));
    return snap.docs.map((d) => ({ ...(d.data() as AusenciaRRHH), id: d.id }));
  }

  static async crear(orgId: string, data: Omit<AusenciaRRHH, "id" | "organizationId" | "estado">): Promise<string> {
    const ref = await addDoc(
      collection(db, COLECCION),
      sinUndefined({ ...data, organizationId: orgId, estado: "registrada", creadoEn: serverTimestamp() }),
    );
    return ref.id;
  }

  static async anular(id: string, motivo: string, usuario: string): Promise<void> {
    await updateDoc(doc(db, COLECCION, id), {
      estado: "anulada",
      motivoAnulacion: motivo,
      anuladoPor: usuario,
      anuladoEn: serverTimestamp(),
    });
  }
}
