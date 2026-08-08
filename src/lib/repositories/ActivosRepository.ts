import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
  increment,
  getDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type {
  ArticuloInventario,
  ArticuloInventarioInput,
  Maquinaria,
  MaquinariaInput,
  Traslado,
  TrasladoInput,
  EstadoMaquinaria,
  EstadoTraslado,
} from "@/types/activos";
import { activosService } from "@/lib/services/activosService";

/**
 * ⚠ TIPADO 07-ago-2026 — antes cada método usaba genéricos abiertos
 * (`<T extends object>`, `Record<string, unknown>`), de modo que
 * `saveTraslado(orgId, {})` compilaba sin queja: un traslado sin máquina ni
 * proyecto era un objeto válido para el compilador. Ahora los métodos hablan
 * el contrato de `@/types/activos`, que consolida los tipos que las páginas
 * declaraban por separado.
 */
export class ActivosRepository {
  // --- Inventario ---
  async listInventario(orgId: string): Promise<ArticuloInventario[]> {
    const q = query(
      collection(db, "activos_inventario"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as ArticuloInventario,
    );
  }

  async saveInventario(
    orgId: string,
    data: ArticuloInventarioInput,
  ): Promise<ArticuloInventario> {
    const docRef = await addDoc(collection(db, "activos_inventario"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  /**
   * Ajusta el stock por DELTA, no por valor absoluto.
   *
   * ⚠ BUG CORREGIDO (07-ago-2026): antes era
   *     updateStock(id, stockActual) → updateDoc(..., { stockActual })
   * es decir, sobreescribía el stock con un valor calculado en el cliente.
   * Eso es una condición de carrera clásica ("lost update"): si dos personas
   * leen stock=10 y una suma 5 y otra resta 3, ambas escriben un absoluto
   * (15 y 7) y la última en llegar borra el efecto de la otra — el stock
   * queda mal y sin rastro de por qué.
   *
   * `increment()` resuelve el delta en el SERVIDOR de forma atómica, así que
   * las operaciones concurrentes se acumulan en vez de pisarse. Es el mismo
   * criterio que ya usa `bodegaRepository` (ver su cabecera: "stockActual
   * siempre se modifica con FieldValue.increment").
   *
   * @param delta Cantidad a sumar (positiva) o restar (negativa).
   */
  async ajustarStock(id: string, delta: number) {
    await updateDoc(doc(db, "activos_inventario", id), {
      stockActual: increment(delta),
    });
  }

  // --- Maquinaria ---
  async listMaquinaria(orgId: string): Promise<Maquinaria[]> {
    const q = query(
      collection(db, "activos_maquinaria"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Maquinaria);
  }

  async saveMaquinaria(
    orgId: string,
    data: MaquinariaInput,
  ): Promise<Maquinaria> {
    const docRef = await addDoc(collection(db, "activos_maquinaria"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return { id: docRef.id, ...data, organizationId: orgId };
  }

  /** `estado` acotado a la unión del dominio: antes era `string` libre. */
  async updateMaquinariaEstado(id: string, estado: EstadoMaquinaria) {
    await updateDoc(doc(db, "activos_maquinaria", id), { estado });
  }

  // --- Traslados y Asignaciones ---
  async listTraslados(orgId: string): Promise<Traslado[]> {
    const q = query(
      collection(db, "activos_traslados"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Traslado);
  }

  async saveTraslado(orgId: string, data: TrasladoInput): Promise<Traslado> {
    const docRef = await addDoc(collection(db, "activos_traslados"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });

    const saved: Traslado = { id: docRef.id, ...data, organizationId: orgId };

    // Si el traslado incluye horas y partidaId, imputar costo en la partida.
    // Derivamos `precioHora` desde la ficha `activos_maquinaria` si no fue provisto.
    try {
      const d = data as unknown as { horas?: number; partidaId?: string; precioHora?: number; maquinariaId?: string; proyectoId?: string; responsable?: string };
      const { horas, partidaId, precioHora, maquinariaId, proyectoId, responsable } = d;
      if (horas && partidaId && maquinariaId && proyectoId) {
        // leer ficha de maquinaria para derivar precioHora si es necesario
        let finalPrecioHora = precioHora;
        if (!finalPrecioHora) {
          const maqRef = doc(db, "activos_maquinaria", maquinariaId);
          const maqSnap = await getDoc(maqRef);
          if (maqSnap.exists()) {
              const maq = maqSnap.data() as unknown as Record<string, unknown>;
              const maybePrecio = maq["precioHora"] as unknown;
              const maybeCostoHora = maq["costoHoraHombreCLP"] as unknown;
              finalPrecioHora =
                (typeof maybePrecio === "number" ? maybePrecio : undefined) ??
                (typeof maybeCostoHora === "number" ? maybeCostoHora : undefined) ??
                0;
          } else {
            finalPrecioHora = 0;
          }
        }

        if (horas > 0 && partidaId) {
          await activosService.recordUsoEquipo(proyectoId, partidaId, maquinariaId, horas, finalPrecioHora, responsable);
        }
      }
    } catch (e) {
      // No queremos romper la creación del traslado por un fallo en la imputación
      // Loguear en consola para diagnóstico (Sentry captura si está configurado).
      // Usar console.error deliberadamente; si Sentry está activo lo capturará.
       
      console.error("Error imputando costo desde saveTraslado:", e);
    }

    return saved;
  }

  /** `estado` acotado a la unión del dominio: antes era `string` libre. */
  async updateTrasladoEstado(id: string, estado: EstadoTraslado) {
    await updateDoc(doc(db, "activos_traslados", id), { estado });
  }
}

export const activosRepository = new ActivosRepository();
