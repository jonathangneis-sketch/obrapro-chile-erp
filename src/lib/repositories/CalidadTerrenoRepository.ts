/**
 * Registros de calidad en terreno, en Firestore:
 *   - `proyectos/{id}/hormigonados`
 *   - `proyectos/{id}/protocolos_calidad`
 *
 * Pensado para trabajar SIN SEÑAL con la caché persistente del SDK:
 *   - el id se genera en el equipo y la escritura no se espera: sin conexión la
 *     promesa de Firestore no se resuelve hasta que vuelve la señal, así que se
 *     entrega como `confirmado` y la pantalla sigue;
 *   - sin transacciones (fallan sin señal). Cada probeta y cada vínculo a una NC
 *     se escriben en su propia clave para que dos personas no se pisen.
 * Permisos: regla comodín de `proyectos/{id}/{coleccion}` (leen los miembros,
 * escriben owner/editor).
 */
import {
  collection,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import type { RegistroCalidadBase } from "@/lib/domain/calidad/comun";
import type { Hormigonado } from "@/lib/domain/calidad/hormigones";
import type { Protocolo } from "@/lib/domain/calidad/protocolos";
import { resumenPendientesCalidad, type ResumenPendientesCalidad } from "@/lib/domain/calidad/pendientes";

export interface RegistrosCalidad {
  hormigonados: Hormigonado;
  protocolos_calidad: Protocolo;
}
export type ColeccionCalidad = keyof RegistrosCalidad;

/** Escritura ya aplicada en el equipo. `confirmado` se resuelve cuando la acepta el servidor. */
export interface EscrituraCalidad {
  id: string;
  actualizadoEn: string;
  confirmado: Promise<void>;
}

const col = (proyectoId: string, coleccion: ColeccionCalidad) => collection(db, "proyectos", proyectoId, coleccion);

/** Quita los `undefined` (Firestore los rechaza), también dentro de listas y objetos. */
function sinIndefinidos(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sinIndefinidos);
  if (v && typeof v === "object")
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, sinIndefinidos(x)]));
  return v;
}

export const calidadTerrenoRepository = {
  /** Lista en vivo. `desdeCache` avisa que son los datos del equipo, sin confirmar con el servidor. */
  suscribir<C extends ColeccionCalidad>(
    proyectoId: string,
    coleccion: C,
    alCambiar: (lista: RegistrosCalidad[C][], desdeCache: boolean) => void,
    alFallar: (err: unknown) => void,
  ): () => void {
    return onSnapshot(
      col(proyectoId, coleccion),
      { includeMetadataChanges: true },
      (snap) =>
        alCambiar(
          snap.docs.map(
            (d) => ({ ...d.data(), id: d.id, pendienteDeEnviar: d.metadata.hasPendingWrites }) as RegistrosCalidad[C],
          ),
          snap.metadata.fromCache,
        ),
      (err) => {
        console.error(`[calidad] suscripción ${coleccion}`, err);
        alFallar(err);
      },
    );
  },

  crear<C extends ColeccionCalidad>(
    proyectoId: string,
    coleccion: C,
    datos: Omit<RegistrosCalidad[C], "id" | "pendienteDeEnviar">,
  ): EscrituraCalidad {
    const ref = doc(col(proyectoId, coleccion));
    const { actualizadoEn } = datos as Pick<RegistroCalidadBase, "actualizadoEn">;
    return { id: ref.id, actualizadoEn, confirmado: setDoc(ref, sinIndefinidos(datos) as Record<string, unknown>) };
  },

  /** Cambia solo las claves indicadas (acepta rutas «probetas.id»); una clave en `undefined` se borra. */
  actualizar(proyectoId: string, coleccion: ColeccionCalidad, id: string, cambios: Record<string, unknown>): EscrituraCalidad {
    const actualizadoEn = new Date().toISOString();
    const limpio = Object.fromEntries(
      Object.entries(cambios).map(([k, v]) => [k, v === undefined ? deleteField() : sinIndefinidos(v)]),
    );
    return { id, actualizadoEn, confirmado: updateDoc(doc(col(proyectoId, coleccion), id), { ...limpio, actualizadoEn }) };
  },
};

/**
 * Probetas pendientes de una obra (lectura única, para el Inicio).
 * Si falla, lanza: quien la use no debe mostrar 0. `desdeCache: true` significa
 * que no hubo señal y el conteo puede estar incompleto.
 */
export async function listarPendientesCalidad(
  proyectoId: string,
): Promise<Omit<ResumenPendientesCalidad, "protocolosObservados"> & { desdeCache: boolean }> {
  // Solo hormigones: el Inicio muestra probetas y leer los protocolos gastaría cuota.
  const h = await getDocs(col(proyectoId, "hormigonados"));
  const { probetasPorEnsayar, probetasVencidas } = resumenPendientesCalidad(
    h.docs.map((d) => d.data() as Hormigonado),
    [],
    fechaISOLocal(),
  );
  return { probetasPorEnsayar, probetasVencidas, desdeCache: h.metadata.fromCache };
}
